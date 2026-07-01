"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiRequest, type AuthResult } from "../../lib/auth/api";
import { saveAuthToken } from "../../lib/auth/storage";

type AuthMode = "login" | "signup";
type AuthView = "login" | "signup" | "forgot" | "reset";

type AuthFormProps = {
  mode: AuthMode;
};

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const [view, setView] = useState<AuthView>(mode);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resetToken, setResetToken] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const token = params.get("resetToken")?.trim() ?? "";

    if (token) {
      setResetToken(token);
      setView("reset");
      setMessage("Choose a new password to finish resetting your account.");
      setError(null);
      return;
    }

    setView(mode);
  }, [mode]);

  async function handleSubmit(formData: FormData) {
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      if (view === "forgot") {
        const companySlug = String(formData.get("companySlug") ?? "").trim();
        const email = String(formData.get("email") ?? "").trim();

        await apiRequest<{ accepted: boolean }>("/api/v1/auth/forgot-password", {
          method: "POST",
          body: JSON.stringify({ companySlug, email })
        });

        setMessage(
          "If that workspace and email exist, a reset link is on its way."
        );
        return;
      }

      if (view === "reset") {
        const password = String(formData.get("password") ?? "");
        const confirmPassword = String(formData.get("confirmPassword") ?? "");

        if (password !== confirmPassword) {
          throw new Error("Passwords do not match.");
        }

        await apiRequest<{ success: boolean }>("/api/v1/auth/reset-password", {
          method: "POST",
          body: JSON.stringify({
            token: resetToken,
            password
          })
        });

        setMessage("Password updated. You can sign in with the new password now.");
        setView("login");
        setResetToken("");

        if (typeof window !== "undefined") {
          const url = new URL(window.location.href);
          url.searchParams.delete("resetToken");
          window.history.replaceState({}, "", url.toString());
        }

        return;
      }

      const payload =
        view === "signup"
          ? {
              companyName: String(formData.get("companyName") ?? ""),
              companySlug: String(formData.get("companySlug") ?? ""),
              fullName: String(formData.get("fullName") ?? ""),
              email: String(formData.get("email") ?? ""),
              password: String(formData.get("password") ?? "")
            }
          : {
              companySlug: String(formData.get("companySlug") ?? ""),
              email: String(formData.get("email") ?? ""),
              password: String(formData.get("password") ?? "")
            };

      const result = await apiRequest<AuthResult>(
        view === "signup" ? "/api/v1/auth/register" : "/api/v1/auth/login",
        {
          method: "POST",
          body: JSON.stringify(payload)
        }
      );

      saveAuthToken(result.token);
      router.push("/workspace");
      router.refresh();
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : "Authentication failed."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      className="auth-form"
      action={(formData) => {
        void handleSubmit(formData);
      }}
    >
      {view === "signup" ? (
        <>
          <label className="field">
            <span>Company name</span>
            <input name="companyName" placeholder="StepUp Online" autoComplete="organization" required />
          </label>
          <label className="field">
            <span>Company slug</span>
            <input name="companySlug" placeholder="stepup-labs" required />
          </label>
          <label className="field">
            <span>Your full name</span>
            <input name="fullName" placeholder="Vidit Somvanshi" autoComplete="name" required />
          </label>
        </>
      ) : view === "forgot" ? (
        <label className="field">
          <span>Company slug</span>
          <input name="companySlug" placeholder="stepup-labs" required />
        </label>
      ) : view === "reset" ? null : (
        <label className="field">
          <span>Company slug</span>
          <input name="companySlug" placeholder="stepup-labs" required />
        </label>
      )}

      {view !== "reset" ? (
        <label className="field">
          <span>Email</span>
          <input
            name="email"
            type="email"
            placeholder="hello@stepup-online.net"
            autoComplete="email"
            required
          />
        </label>
      ) : null}

      {view !== "forgot" ? (
        <label className="field">
          <span>{view === "reset" ? "New password" : "Password"}</span>
          <input
            name="password"
            type="password"
            placeholder="Minimum 10 characters"
            autoComplete={view === "login" ? "current-password" : "new-password"}
            required
          />
        </label>
      ) : null}

      {view === "reset" ? (
        <label className="field">
          <span>Confirm new password</span>
          <input
            name="confirmPassword"
            type="password"
            placeholder="Repeat new password"
            autoComplete="new-password"
            required
          />
        </label>
      ) : null}

      {message ? <p className="form-note" role="status" aria-live="polite">{message}</p> : null}
      {error ? <p className="form-error" role="alert" aria-live="assertive">{error}</p> : null}

      <button className="button button-primary" type="submit" disabled={loading}>
        {loading
          ? "Working..."
          : view === "signup"
            ? "Create workspace"
            : view === "forgot"
              ? "Send reset link"
              : view === "reset"
                ? "Reset password"
                : "Sign in"}
      </button>

      <div className="form-actions-inline">
        {view === "login" ? (
          <button
            className="button button-ghost"
            type="button"
            onClick={() => {
              setView("forgot");
              setError(null);
              setMessage("Enter the workspace slug and email tied to your account.");
            }}
          >
            Forgot password?
          </button>
        ) : null}

        {view === "forgot" ? (
          <button
            className="button button-ghost"
            type="button"
            onClick={() => {
              setView("login");
              setError(null);
              setMessage(null);
            }}
          >
            Back to sign in
          </button>
        ) : null}

        {view === "reset" ? (
          <button
            className="button button-ghost"
            type="button"
            onClick={() => {
              setView("login");
              setResetToken("");
              setError(null);
              setMessage(null);
              if (typeof window !== "undefined") {
                const url = new URL(window.location.href);
                url.searchParams.delete("resetToken");
                window.history.replaceState({}, "", url.toString());
              }
            }}
          >
            Cancel reset
          </button>
        ) : null}
      </div>
    </form>
  );
}
