import os
import secrets
import sys
from pathlib import Path

import paramiko


HOST = os.environ["STEPUP_SSH_HOST"]
USER = os.environ["STEPUP_SSH_USER"]
PASSWORD = os.environ["STEPUP_SSH_PASSWORD"]
LOCAL_ARCHIVE = Path(os.environ["STEPUP_DEPLOY_ARCHIVE"]).resolve()
REMOTE_ARCHIVE = "/root/stepup-deploy-lean.tgz"
REMOTE_ROOT = "/var/www/stepup"


def print_safe(text: str) -> None:
    sys.stdout.write(text.encode("ascii", "ignore").decode())
    if not text.endswith("\n"):
        sys.stdout.write("\n")


def run(client: paramiko.SSHClient, command: str, timeout: int = 3600) -> None:
    print_safe(f"=== {command} ===")
    stdin, stdout, stderr = client.exec_command(command, get_pty=True, timeout=timeout)
    out = stdout.read().decode(errors="ignore")
    err = stderr.read().decode(errors="ignore")
    if out:
        print_safe(out)
    if err:
        print_safe(err)
    status = stdout.channel.recv_exit_status()
    print_safe(f"EXIT {status}")
    if status != 0:
        raise RuntimeError(f"Command failed: {command}")


def main() -> int:
    if not LOCAL_ARCHIVE.exists():
        raise FileNotFoundError(f"Missing archive: {LOCAL_ARCHIVE}")

    client = paramiko.SSHClient()
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    client.connect(hostname=HOST, username=USER, password=PASSWORD, timeout=20)

    transport = client.get_transport()
    if transport:
        transport.set_keepalive(30)

    sftp = client.open_sftp()
    try:
        try:
            sftp.remove(REMOTE_ARCHIVE)
        except IOError:
            pass

        print_safe(f"Uploading {LOCAL_ARCHIVE} to {REMOTE_ARCHIVE}")
        sftp.put(str(LOCAL_ARCHIVE), REMOTE_ARCHIVE)
        print_safe(f"Remote size: {sftp.stat(REMOTE_ARCHIVE).st_size}")

        run(client, f"rm -rf {REMOTE_ROOT} && mkdir -p {REMOTE_ROOT}")
        run(client, f"tar -xzf {REMOTE_ARCHIVE} -C {REMOTE_ROOT}", timeout=1800)

        api_env = "\n".join(
            [
                "NODE_ENV=production",
                "HOST=0.0.0.0",
                "PORT=4000",
                "APP_ORIGIN=http://168.231.123.213",
                "CORS_ORIGINS=http://168.231.123.213,http://stepup-online.net,https://stepup-online.net,http://www.stepup-online.net,https://www.stepup-online.net,http://stepup-online.info,https://stepup-online.info,http://www.stepup-online.info,https://www.stepup-online.info,http://stepup-online.store,https://stepup-online.store,http://www.stepup-online.store,https://www.stepup-online.store,http://stepup-online.xyz,https://stepup-online.xyz,http://www.stepup-online.xyz,https://www.stepup-online.xyz,http://stepup-online.shop,https://stepup-online.shop,http://www.stepup-online.shop,https://www.stepup-online.shop",
                "DATABASE_URL=file:./prisma/prod.db",
                f"JWT_SECRET={secrets.token_urlsafe(48)}",
                "RATE_LIMIT_MAX=500",
                "RATE_LIMIT_WINDOW=1 minute",
                ""
            ]
        )
        web_env = "NEXT_PUBLIC_API_BASE_URL=http://168.231.123.213/api\n"
        nginx_conf = """server {
    listen 80;
    server_name stepup-online.net www.stepup-online.net stepup-online.info www.stepup-online.info stepup-online.store www.stepup-online.store stepup-online.xyz www.stepup-online.xyz stepup-online.shop www.stepup-online.shop 168.231.123.213;
    client_max_body_size 50M;

    location /api/ {
        proxy_pass http://127.0.0.1:4000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
"""

        for remote_path, content in [
            (f"{REMOTE_ROOT}/apps/api/.env", api_env),
            (f"{REMOTE_ROOT}/apps/web/.env.production", web_env),
            ("/etc/nginx/sites-available/stepup", nginx_conf)
        ]:
            remote_file = sftp.file(remote_path, "w")
            remote_file.write(content)
            remote_file.flush()
            remote_file.close()

        commands = [
            f"cd {REMOTE_ROOT} && pnpm install --no-frozen-lockfile",
            f"cd {REMOTE_ROOT}/apps/api && pnpm prisma:generate",
            f"cd {REMOTE_ROOT}/apps/api && pnpm prisma:push",
            f"cd {REMOTE_ROOT}/apps/api && pnpm build",
            f"cd {REMOTE_ROOT}/apps/web && pnpm build",
            "pm2 delete stepup-api || true",
            "pm2 delete stepup-web || true",
            f"pm2 start dist/server.js --name stepup-api --cwd {REMOTE_ROOT}/apps/api",
            f"pm2 start pnpm --name stepup-web --cwd {REMOTE_ROOT}/apps/web -- start -- --hostname 0.0.0.0 --port 3000",
            "pm2 save",
            "pm2 startup systemd -u root --hp /root || true",
            "rm -f /etc/nginx/sites-enabled/default",
            "ln -sf /etc/nginx/sites-available/stepup /etc/nginx/sites-enabled/stepup",
            "nginx -t",
            "systemctl restart nginx",
            "systemctl enable nginx",
            "systemctl enable ollama || true",
            "systemctl restart ollama || true",
            "ollama pull llama3.2:3b || true",
            "ss -tulpn | grep -E ':80|:3000|:4000|:11434' || true"
        ]

        for command in commands:
            run(client, command, timeout=7200)

        return 0
    finally:
        sftp.close()
        client.close()


if __name__ == "__main__":
    raise SystemExit(main())
