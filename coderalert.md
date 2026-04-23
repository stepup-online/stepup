# StepUp CODER ALERT — Communication Infrastructure Guide
## Everything A to Z: Custom Mail, SMS, WhatsApp for StepUp

> This file is the complete technical reference for every developer building StepUp's communication stack.
> Read this before touching mail, SMS, WhatsApp, or messaging code.

---

## QUICK ANSWER FIRST

| What You Want | Solution | Cost | Difficulty |
|---------------|----------|------|------------|
| Send email from StepUp | Self-host **Postal** (our own SendGrid) | ~$20/month server | Medium |
| Customer connects their own email | **Bring Your Own SMTP** (they enter Gmail/Outlook creds) | $0 forever | Low |
| Send SMS | **Android SMS Gateway** (phones + SIM cards) | ~$100 hardware + SIM cost | Medium |
| Customer connects their own SMS | **Bring Your Own API Key** (Fast2SMS/MSG91) | $0 to StepUp | Low |
| WhatsApp (internal/small scale) | **Evolution API** (Baileys-based, self-hosted) | $0 + server | Medium |
| WhatsApp (production/safe) | Customer connects **Meta WhatsApp Cloud API** | 1000 free convos/month | Medium |
| Build something like Twilio | Possible but takes 12+ months + $100k legal | Very high | Very Hard |

---

## PART 1 — EMAIL

### 1A. The Two Approaches

**Approach 1: Customer Brings Their Own SMTP (Recommended to build first)**

Every customer enters their own SMTP settings in StepUp Settings.
StepUp just uses their credentials to send. StepUp pays nothing.

```
Customer's StepUp Settings page:
┌─────────────────────────────────────┐
│ SMTP Host:     smtp.gmail.com       │
│ SMTP Port:     587                  │
│ Username:      john@company.com     │
│ Password:      ●●●●●●●●●●●●         │
│ From Name:     John at Acme         │
└─────────────────────────────────────┘
```

Providers customers can use (all free for them):
- Gmail → smtp.gmail.com:587 (500 emails/day free)
- Outlook → smtp-mail.outlook.com:587 (300/day free)
- Zoho Mail → smtp.zoho.com:587 (free plan)
- Their own company mail server → unlimited
- Brevo free account → smtp-relay.brevo.com:587 (300/day free)

This is how Chatwoot, n8n, Frappe/ERPNext all handle email.

**Approach 2: StepUp Self-Hosts Postal (Our Own Email Platform)**

StepUp runs Postal on its own server. All customers send through StepUp's Postal.
Customers don't need to configure anything — email just works.

```
StepUp Server (runs Postal)
    ↓
Customer sends email via StepUp UI
    ↓
Postal queues + sends via our outbound IP
    ↓
Recipient's inbox
```

---

### 1B. How to Implement Bring-Your-Own-SMTP in StepUp

**Step 1 — Database model (add to schema.prisma)**

```prisma
model TenantSmtpConfig {
  id           String   @id @default(cuid())
  tenantId     String   @unique
  smtpHost     String
  smtpPort     Int      @default(587)
  smtpUser     String
  smtpPassword String   // store encrypted with AES-256
  fromName     String
  fromEmail    String
  isVerified   Boolean  @default(false)
  testedAt     DateTime?
  createdAt    DateTime @default(now())
}
```

**Step 2 — Install Nodemailer**

```bash
cd apps/api
npm install nodemailer
npm install -D @types/nodemailer
```

**Step 3 — Create mail sender service**

```typescript
// apps/api/src/services/mail.sender.ts
import nodemailer from 'nodemailer'
import { prisma } from '../db'

export async function sendEmail(tenantId: string, options: {
  to: string | string[]
  subject: string
  html: string
  text?: string
  replyTo?: string
}) {
  // Load tenant SMTP config
  const config = await prisma.tenantSmtpConfig.findUnique({
    where: { tenantId }
  })

  if (!config || !config.isVerified) {
    throw new Error('No verified SMTP config for this tenant')
  }

  const transporter = nodemailer.createTransport({
    host: config.smtpHost,
    port: config.smtpPort,
    secure: config.smtpPort === 465,
    auth: {
      user: config.smtpUser,
      pass: decrypt(config.smtpPassword) // AES-256 decrypt
    },
    tls: { rejectUnauthorized: true }
  })

  const result = await transporter.sendMail({
    from: `"${config.fromName}" <${config.fromEmail}>`,
    to: Array.isArray(options.to) ? options.to.join(', ') : options.to,
    subject: options.subject,
    html: options.html,
    text: options.text,
    replyTo: options.replyTo
  })

  return result
}

// Test connection before saving
export async function testSmtpConnection(config: {
  smtpHost: string
  smtpPort: number
  smtpUser: string
  smtpPassword: string
}) {
  const transporter = nodemailer.createTransport({
    host: config.smtpHost,
    port: config.smtpPort,
    secure: config.smtpPort === 465,
    auth: { user: config.smtpUser, pass: config.smtpPassword }
  })
  await transporter.verify() // throws if connection fails
  return true
}
```

**Step 4 — Encrypt/Decrypt passwords at rest**

```typescript
// apps/api/src/lib/crypto.ts
import { createCipheriv, createDecipheriv, randomBytes } from 'crypto'

const KEY = Buffer.from(process.env.ENCRYPTION_KEY!, 'hex') // 32 bytes = 64 hex chars
const ALGO = 'aes-256-gcm'

export function encrypt(text: string): string {
  const iv = randomBytes(16)
  const cipher = createCipheriv(ALGO, KEY, iv)
  const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`
}

export function decrypt(stored: string): string {
  const [ivHex, tagHex, encHex] = stored.split(':')
  const decipher = createDecipheriv(ALGO, KEY, Buffer.from(ivHex, 'hex'))
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'))
  return decipher.update(Buffer.from(encHex, 'hex')) + decipher.final('utf8')
}
```

Add to .env:
```env
ENCRYPTION_KEY=your-64-char-hex-key-here
# Generate with: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

**Step 5 — Use sendEmail anywhere in StepUp**

```typescript
// In any service — invoicing, desk, hr, etc.
import { sendEmail } from '../../services/mail.sender'

// Send invoice
await sendEmail(session.tenant.id, {
  to: customer.email,
  subject: `Invoice #${invoice.number} from ${session.tenant.name}`,
  html: `<p>Please find your invoice attached...</p>`
})

// Send ticket update
await sendEmail(session.tenant.id, {
  to: ticket.customerEmail,
  subject: `[Ticket #${ticket.number}] Update from support`,
  html: renderTicketEmail(ticket)
})
```

---

### 1C. Self-Hosted Postal (StepUp's Own Mail Platform)

Use this when you want customers to NOT have to configure SMTP — email just works out of the box.

**What Postal is:**
- Open-source SendGrid alternative
- HTTP API + SMTP relay
- Multi-tenant (each customer = organization in Postal)
- Inbound + outbound email
- Bounce tracking, webhooks, analytics

**Docker deployment:**

```bash
# Clone Postal
git clone https://github.com/postalserver/postal
cd postal

# Configure
cp config/postal.yml.example config/postal.yml
# Edit config/postal.yml with your domain, database settings

# Start
docker compose up -d

# Create admin user
docker compose exec postal postal initialize
docker compose exec postal postal make-user
```

**Integrate Postal HTTP API into StepUp:**

```typescript
// apps/api/src/services/postal.sender.ts
export async function sendViaPostal(options: {
  to: string[]
  from: string
  subject: string
  htmlBody: string
  textBody?: string
}) {
  const response = await fetch(`${process.env.POSTAL_URL}/api/v1/send/message`, {
    method: 'POST',
    headers: {
      'X-Server-API-Key': process.env.POSTAL_API_KEY!,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      to: options.to,
      from: options.from,
      subject: options.subject,
      html_body: options.htmlBody,
      plain_body: options.textBody
    })
  })
  return response.json()
}
```

**DNS Records Required (for your mail domain):**

```dns
; A record
mail.stepup.app → YOUR_SERVER_IP

; MX record
stepup.app MX 10 mail.stepup.app

; SPF
stepup.app TXT "v=spf1 ip4:YOUR_SERVER_IP ~all"

; DKIM (Postal generates this key)
postal._domainkey.stepup.app TXT "v=DKIM1; k=rsa; p=YOUR_PUBLIC_KEY"

; DMARC
_dmarc.stepup.app TXT "v=DMARC1; p=quarantine; rua=mailto:dmarc@stepup.app"

; PTR (set this at your hosting provider)
YOUR_SERVER_IP → mail.stepup.app
```

**CRITICAL WARNING about deliverability:**
- New IP = zero reputation. Start with 100 emails/day, ramp up over 60 days
- Many VPS providers (AWS, DigitalOcean, Vultr) BLOCK port 25 by default
  - Hetzner allows port 25 (good choice)
  - AWS: Submit support ticket to enable
  - Use a dedicated IP ($3-5/month extra)
- Without proper SPF+DKIM+DMARC: Gmail/Outlook will reject your emails
- Check IP reputation at: mxtoolbox.com/blacklists.aspx

---

### 1D. Email Security Checklist (Do This Before Going Live)

```
[ ] SPF record set (TXT on your domain)
[ ] DKIM keys generated and DNS record set
[ ] DMARC record set (start with p=none, move to p=quarantine later)
[ ] PTR/rDNS record matches your mail hostname
[ ] TLS certificate valid on mail server
[ ] Port 25 open on hosting provider
[ ] IP not on any blacklist (check mxtoolbox.com)
[ ] SMTP password encrypted at rest in database
[ ] Rate limiting on email API (prevent abuse)
[ ] Unsubscribe header on marketing emails
[ ] Bounce handling (suppress hard bounces)
```

---

## PART 2 — SMS

### 2A. The Two Approaches

**Approach 1: Customer Brings Their Own SMS API Key (Recommended)**

Customer creates a free account at Fast2SMS/MSG91 and pastes their API key in StepUp Settings.
StepUp uses their key to send. StepUp pays $0.

```
Customer's StepUp Settings → Integrations → SMS:
┌─────────────────────────────────────┐
│ Provider: [Fast2SMS ▼]              │
│ API Key:  [●●●●●●●●●●●●●●●●]        │
│ Sender ID: MYCOMP                   │
│ [Test Send]  [Save]                 │
└─────────────────────────────────────┘
```

**Approach 2: Android Phone Gateway (StepUp's Own Free SMS)**

StepUp runs old Android phones as SMS gateways. Each phone has a SIM card.
When StepUp needs to send an SMS, it routes through one of these phones.
Cost = SIM card charges only. No per-API-call fees.

This is what small SaaS companies in India use to avoid SMS API costs.

---

### 2B. How to Implement Bring-Your-Own-SMS in StepUp

**Supported providers to implement:**

```typescript
// apps/api/src/services/sms.sender.ts

type SmsProvider = 'FAST2SMS' | 'MSG91' | 'TEXTLOCAL' | 'TWILIO'

export async function sendSms(tenantId: string, to: string, message: string) {
  const config = await getTenantSmsConfig(tenantId)

  switch (config.provider) {
    case 'FAST2SMS':
      return sendViaFast2SMS(config.apiKey, to, message)
    case 'MSG91':
      return sendViaMSG91(config.apiKey, config.senderId, to, message)
    case 'TEXTLOCAL':
      return sendViaTextLocal(config.apiKey, config.senderId, to, message)
    case 'TWILIO':
      return sendViaTwilio(config.accountSid, config.authToken, config.fromNumber, to, message)
  }
}

// Fast2SMS (cheapest India option — ₹0.10/SMS)
async function sendViaFast2SMS(apiKey: string, to: string, message: string) {
  const response = await fetch('https://www.fast2sms.com/dev/bulkV2', {
    method: 'POST',
    headers: { authorization: apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      route: 'q',
      message,
      language: 'english',
      flash: 0,
      numbers: to.replace('+91', '') // Fast2SMS uses 10-digit numbers
    })
  })
  return response.json()
}

// MSG91
async function sendViaMSG91(apiKey: string, senderId: string, to: string, message: string) {
  const response = await fetch('https://api.msg91.com/api/v5/flow/', {
    method: 'POST',
    headers: { authkey: apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      template_id: 'YOUR_TEMPLATE_ID',
      recipients: [{ mobiles: to, message }]
    })
  })
  return response.json()
}
```

---

### 2C. Android SMS Gateway (StepUp's Own Free SMS Infrastructure)

**What it is:**
Old Android phones + SIM cards act as SMS modems. StepUp sends HTTP requests to an app on each phone, which sends the SMS via the SIM card.

**Cost:**
- Old Android phone: ₹1,000–3,000 (refurbished)
- SIM card: ₹20 activation + prepaid credits
- 1 SIM on Jio/BSNL = unlimited SMS plan exists (₹99/month unlimited)
- Or: pay per SMS at carrier rate (~₹0.05–0.10/SMS)

**Architecture:**

```
StepUp API Server
    ↓ (HTTP POST)
Android SMS Gateway App (running on old phone)
    ↓ (Android SmsManager API)
SIM Card
    ↓ (Carrier network)
Recipient's phone
```

**Step 1 — Install Android SMS Gateway app on phone**

Use: https://github.com/capcom6/android-sms-gateway

```
1. Install APK on Android phone
2. Open app → get local IP address shown on screen
3. App runs HTTP server on port 8080
4. Phone stays connected to WiFi
```

**Step 2 — StepUp sends SMS via the phone**

```typescript
// apps/api/src/services/android-sms-gateway.ts

interface AndroidGatewayConfig {
  deviceUrl: string    // e.g. http://192.168.1.100:8080
  deviceToken: string  // set in the app settings
}

export async function sendViAndroidGateway(
  config: AndroidGatewayConfig,
  to: string,
  message: string
) {
  const response = await fetch(`${config.deviceUrl}/api/v1/message`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${config.deviceToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      message,
      phoneNumbers: [to],
      simNumber: 1 // which SIM slot (1 or 2 for dual SIM)
    })
  })

  if (!response.ok) {
    throw new Error(`Android gateway error: ${response.statusText}`)
  }

  return response.json()
}
```

**Step 3 — Multi-phone load balancing**

```typescript
// For scale — round robin across multiple phones
const gateways = [
  { deviceUrl: 'http://192.168.1.100:8080', deviceToken: 'token1' },
  { deviceUrl: 'http://192.168.1.101:8080', deviceToken: 'token2' },
  { deviceUrl: 'http://192.168.1.102:8080', deviceToken: 'token3' },
]

let currentIndex = 0

export async function sendSmsViaGatewayPool(to: string, message: string) {
  const gateway = gateways[currentIndex % gateways.length]
  currentIndex++
  return sendViAndroidGateway(gateway, to, message)
}
```

**Step 4 — Make it accessible from cloud server**

The phone is on your local network but StepUp server might be in cloud.
Options:
```
Option A: Run StepUp server on same local network as phones
Option B: Use ngrok to expose phone's HTTP server to internet
  ngrok http 8080 → https://abc123.ngrok.io (then use that URL)
Option C: Phone connects to StepUp server via WebSocket (reverse tunnel)
```

**Limits per phone:**
- ~50–150 SMS per minute
- 1 phone = enough for small businesses
- 3 phones = enough for medium load
- Carrier may throttle if too many go to same recipient

---

### 2D. India-Specific SMS Notes

```
DLT Registration (MANDATORY in India since 2021):
- Telecom Regulatory Authority of India (TRAI) requires all businesses
  to register on DLT (Distributed Ledger Technology) platform
- Register at: https://www.vodafone.in/dlt OR Jio DLT OR Airtel DLT
- Register your: Entity (business), Headers (Sender IDs), Templates
- Without DLT registration → SMS gets blocked by carriers
- Cost: Free to register
- Time: 2-7 working days approval

SMS Types:
- Transactional: OTPs, alerts (no DLT template needed for OTPs)
- Promotional: Marketing messages (strict rules, only 9am-9pm)
- Service Implicit: Bills, account info
- Service Explicit: Opted-in service messages
```

---

## PART 3 — WHATSAPP

### 3A. The Two Approaches

**Approach 1: Customer Connects Their Own WhatsApp Number**

Using Evolution API (open-source), each customer scans a QR code to connect their WhatsApp number.
StepUp stores the session. Messages go through their own number.

Risk: Against Meta ToS. Accounts can get banned. Use for small/internal use.

**Approach 2: Meta WhatsApp Cloud API (Safe & Legal)**

Customer creates a Meta Business account and connects their WhatsApp Business number.
First 1,000 service conversations/month are FREE.
This is the safe, production-grade approach.

---

### 3B. Evolution API Setup (Self-Hosted WhatsApp)

```bash
# docker-compose.yml for Evolution API
version: '3'
services:
  evolution-api:
    image: atendai/evolution-api:latest
    ports:
      - "8080:8080"
    environment:
      - AUTHENTICATION_API_KEY=your-secret-key
      - DATABASE_ENABLED=true
      - DATABASE_CONNECTION_URI=postgresql://user:pass@postgres:5432/evolution
      - REDIS_ENABLED=true
      - REDIS_URI=redis://redis:6379
    volumes:
      - evolution_instances:/evolution/instances
```

**Create a session per tenant:**

```typescript
// apps/api/src/services/whatsapp.evolution.ts

const EVOLUTION_URL = process.env.EVOLUTION_API_URL!
const EVOLUTION_KEY = process.env.EVOLUTION_API_KEY!

// Create a new WhatsApp session for a tenant
export async function createSession(tenantSlug: string) {
  const response = await fetch(`${EVOLUTION_URL}/instance/create`, {
    method: 'POST',
    headers: {
      'apikey': EVOLUTION_KEY,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      instanceName: tenantSlug,
      qrcode: true,
      integration: 'WHATSAPP-BAILEYS'
    })
  })
  return response.json() // contains QR code base64 image
}

// Get QR code for tenant to scan
export async function getQRCode(tenantSlug: string) {
  const response = await fetch(`${EVOLUTION_URL}/instance/connect/${tenantSlug}`, {
    headers: { 'apikey': EVOLUTION_KEY }
  })
  return response.json() // { base64: "data:image/png;base64,..." }
}

// Send a message
export async function sendWhatsAppMessage(tenantSlug: string, to: string, message: string) {
  const response = await fetch(`${EVOLUTION_URL}/message/sendText/${tenantSlug}`, {
    method: 'POST',
    headers: {
      'apikey': EVOLUTION_KEY,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      number: to, // e.g. "919876543210@s.whatsapp.net"
      text: message
    })
  })
  return response.json()
}

// Check connection status
export async function getConnectionStatus(tenantSlug: string) {
  const response = await fetch(`${EVOLUTION_URL}/instance/connectionState/${tenantSlug}`, {
    headers: { 'apikey': EVOLUTION_KEY }
  })
  return response.json() // { instance: { state: "open" | "close" | "connecting" } }
}
```

**StepUp UI flow for connecting WhatsApp:**
```
Tenant opens Settings → Integrations → WhatsApp
  → Clicks "Connect WhatsApp"
  → StepUp calls createSession(tenantSlug)
  → Shows QR code image on screen
  → User opens WhatsApp on phone → Linked Devices → Scan QR
  → StepUp polls getConnectionStatus every 3 seconds
  → When state = "open" → show "Connected ✅"
  → Store connection status in DB
```

---

### 3C. Meta WhatsApp Cloud API (Safe Production Option)

```typescript
// apps/api/src/services/whatsapp.meta.ts

export async function sendWhatsAppViaMeta(options: {
  accessToken: string      // customer's Meta permanent token
  phoneNumberId: string    // customer's WhatsApp number ID
  to: string               // recipient's phone number
  message: string
}) {
  const response = await fetch(
    `https://graph.facebook.com/v19.0/${options.phoneNumberId}/messages`,
    {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${options.accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: options.to,
        type: 'text',
        text: { body: options.message }
      })
    }
  )
  return response.json()
}

// Send template message (required for first message to a customer)
export async function sendWhatsAppTemplate(options: {
  accessToken: string
  phoneNumberId: string
  to: string
  templateName: string    // must be approved by Meta
  languageCode: string    // e.g. "en_US"
  components?: any[]      // template variables
}) {
  const response = await fetch(
    `https://graph.facebook.com/v19.0/${options.phoneNumberId}/messages`,
    {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${options.accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: options.to,
        type: 'template',
        template: {
          name: options.templateName,
          language: { code: options.languageCode },
          components: options.components
        }
      })
    }
  )
  return response.json()
}
```

**Free tier:**
```
1,000 service conversations/month per WhatsApp Business Number = FREE
After 1,000: ~₹0.58–₹1.20 per conversation (paid by customer using their Meta account)
```

---

## PART 4 — UNIFIED CHANNELS ARCHITECTURE IN StepUp

### 4A. Database Schema for Channels

```prisma
// Add to schema.prisma

model TenantChannel {
  id          String      @id @default(cuid())
  tenantId    String
  type        ChannelType // SMTP, SMS_FAST2SMS, SMS_MSG91, SMS_ANDROID, WA_EVOLUTION, WA_META
  name        String      // "Primary Email", "Support SMS", etc.
  configJson  String      // AES-256 encrypted JSON of credentials
  isActive    Boolean     @default(false)
  isVerified  Boolean     @default(false)
  testedAt    DateTime?
  createdAt   DateTime    @default(now())
  updatedAt   DateTime    @updatedAt

  tenant      Tenant      @relation(fields: [tenantId], references: [id])
  @@index([tenantId, type])
}

enum ChannelType {
  SMTP
  SMS_FAST2SMS
  SMS_MSG91
  SMS_TEXTLOCAL
  SMS_ANDROID_GATEWAY
  SMS_TWILIO
  WA_EVOLUTION
  WA_META
}
```

### 4B. Universal Send Function

```typescript
// apps/api/src/services/channels.ts
// One function to rule them all — any module calls this

import { sendEmail } from './mail.sender'
import { sendSms } from './sms.sender'
import { sendWhatsAppMessage } from './whatsapp.evolution'
import { sendWhatsAppViaMeta } from './whatsapp.meta'

export type MessageChannel = 'EMAIL' | 'SMS' | 'WHATSAPP'

export async function sendMessage(tenantId: string, options: {
  channel: MessageChannel
  to: string
  subject?: string    // email only
  message: string
  html?: string       // email only
}) {
  switch (options.channel) {
    case 'EMAIL':
      return sendEmail(tenantId, {
        to: options.to,
        subject: options.subject!,
        html: options.html ?? `<p>${options.message}</p>`,
        text: options.message
      })

    case 'SMS':
      return sendSms(tenantId, options.to, options.message)

    case 'WHATSAPP':
      return sendWhatsApp(tenantId, options.to, options.message)
  }
}

// Usage in any module:
// await sendMessage(session.tenant.id, {
//   channel: 'EMAIL',
//   to: customer.email,
//   subject: 'Your invoice is ready',
//   message: 'Please find your invoice...'
// })
```

---

## PART 5 — CAN WE BUILD SOMETHING LIKE TWILIO?

### Short Answer: Yes, but not right now.

**What Twilio actually is:**
Twilio is a carrier aggregator. They have:
- Direct SMPP connections to AT&T, Verizon, T-Mobile, Jio, Airtel, etc.
- 100+ carrier agreements (took years to negotiate)
- TCPA/DLT compliance automation
- $100k+ in legal infrastructure
- Tens of millions in capital to build

**What you can build as a Twilio-like layer on top of Android phones:**

This is a real strategy used by small SaaS companies in India:

```
StepUp "Messaging Service" (your mini-Twilio):

Customer integrates: POST /api/messaging/send { to, message, type }
                         ↓
              StepUp Messaging Service
                    ↓
        ┌───────────────────────────┐
        │   Route based on type:    │
        │   SMS → Android Gateway  │
        │   WhatsApp → Evolution   │
        │   Email → Postal/SMTP    │
        └───────────────────────────┘
                    ↓
            Delivery + status tracking
                    ↓
            Webhook to customer app
```

**Build it as a microservice inside StepUp:**

```typescript
// apps/api/src/modules/messaging/messaging.router.ts
// Public API that any StepUp module (or external app) can call

router.post('/send', async (request, reply) => {
  const { to, message, channel, webhookUrl } = request.body

  // Queue the message (BullMQ)
  const job = await messagingQueue.add('send', {
    tenantId: session.tenant.id,
    to,
    message,
    channel, // EMAIL | SMS | WHATSAPP
    webhookUrl
  })

  return { jobId: job.id, status: 'QUEUED' }
})

router.get('/status/:jobId', async (request, reply) => {
  const job = await messagingQueue.getJob(request.params.jobId)
  return { status: job?.data.status, deliveredAt: job?.data.deliveredAt }
})
```

**This is achievable and free.** Not Twilio-scale, but works for StepUp's customers.

---

## PART 6 — INFRASTRUCTURE SETUP (Complete Server Guide)

### 6A. What Server to Use

```
Recommended: Hetzner Cloud (Germany/Finland)
- Allows port 25 (unlike AWS/DigitalOcean)
- CPX21: 3 vCPU, 4GB RAM, 80GB SSD = €7.49/month
- Clean IP reputation (important for email)
- IPv4 included
```

### 6B. Full Docker Compose Stack

```yaml
# docker-compose.yml for StepUp communication infrastructure

version: '3.8'

services:

  # StepUp API
  api:
    build: ./apps/api
    ports:
      - "3000:3000"
    environment:
      - DATABASE_URL=postgresql://stepup:pass@postgres:5432/stepup
      - REDIS_URL=redis://redis:6379
      - ENCRYPTION_KEY=${ENCRYPTION_KEY}
      - OLLAMA_HOST=http://ollama:11434

  # Postgres
  postgres:
    image: postgres:16-alpine
    volumes:
      - postgres_data:/var/lib/postgresql/data
    environment:
      - POSTGRES_DB=stepup
      - POSTGRES_USER=stepup
      - POSTGRES_PASSWORD=pass

  # Redis (for BullMQ + caching)
  redis:
    image: redis:7-alpine
    volumes:
      - redis_data:/data

  # Postal (self-hosted email platform)
  postal:
    image: ghcr.io/postalserver/postal:latest
    ports:
      - "25:25"    # SMTP inbound
      - "587:587"  # SMTP submission
      - "5000:5000" # Web UI
    volumes:
      - postal_data:/opt/postal/config

  # MinIO (file storage)
  minio:
    image: minio/minio
    ports:
      - "9000:9000"
      - "9001:9001"
    command: server /data --console-address ":9001"
    volumes:
      - minio_data:/data
    environment:
      - MINIO_ROOT_USER=stepup
      - MINIO_ROOT_PASSWORD=${MINIO_PASSWORD}

  # Evolution API (WhatsApp)
  evolution:
    image: atendai/evolution-api:latest
    ports:
      - "8080:8080"
    environment:
      - AUTHENTICATION_API_KEY=${EVOLUTION_KEY}
      - DATABASE_CONNECTION_URI=postgresql://stepup:pass@postgres:5432/evolution

  # Ollama (local AI)
  ollama:
    image: ollama/ollama
    ports:
      - "11434:11434"
    volumes:
      - ollama_data:/root/.ollama
    deploy:
      resources:
        reservations:
          devices:
            - driver: nvidia
              count: all
              capabilities: [gpu] # remove if no GPU

volumes:
  postgres_data:
  redis_data:
  postal_data:
  minio_data:
  ollama_data:
```

---

## PART 7 — IMPLEMENTATION PRIORITY FOR StepUp DEVELOPERS

### Developer 1 (Platform/Backend)
```
Week 1: Set up BullMQ + Redis worker (apps/worker/src/index.ts)
Week 2: Implement TenantChannel schema + SMTP bring-your-own
Week 3: Wire Nodemailer into mail.service.ts (replace fake save-to-DB)
Week 4: Set up Postal for StepUp's own outbound email
Week 5: Set up MinIO + file upload endpoints
```

### Developer 2 (Communication Apps)
```
Week 1: Wire Evolution API → WhatsApp module
Week 2: Android SMS Gateway integration + Fast2SMS/MSG91 provider
Week 3: Replace fake Chat service with Socket.IO real-time
Week 4: Wire LiveKit → Meet module (real video)
Week 5: Implement IMAP sync for Mail inbox (node-imap or imapflow)
```

### Developer 3 (Features/Automation)
```
Week 1: Replace fake Automate "SUCCEEDED" with real BullMQ job execution
Week 2: Replace fake Reports with Puppeteer PDF + ExcelJS generation
Week 3: Implement unified sendMessage() channel router
Week 4: Wire ATMA to Ollama (replace keyword matcher with real LLM)
Week 5: Add Socket.IO to Desk + Notifications center
```

---

## PART 8 — SECURITY RULES FOR ALL CHANNEL CODE

```
NEVER store credentials in plaintext → always AES-256-GCM encrypt
NEVER log API keys or SMTP passwords → sanitize logs
NEVER share SMTP/SMS credentials between tenants → strict tenantId isolation
ALWAYS test SMTP connection before saving → verify() first
ALWAYS rate limit message sending per tenant → prevent abuse
ALWAYS log every message sent with tenantId, timestamp, recipient → audit trail
ALWAYS allow tenants to disconnect/revoke channels
NEVER send to unverified email addresses → verify ownership first
```

---

## PART 9 — ENV VARIABLES NEEDED (Add to .env)

```env
# Encryption (generate with: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")
ENCRYPTION_KEY=64-char-hex-key

# Redis
REDIS_URL=redis://localhost:6379

# Postal (self-hosted email)
POSTAL_URL=https://postal.yourserver.com
POSTAL_API_KEY=your-postal-server-api-key

# Evolution API (WhatsApp)
EVOLUTION_API_URL=http://localhost:8080
EVOLUTION_API_KEY=your-evolution-secret

# Ollama (local AI)
OLLAMA_HOST=http://localhost:11434
OLLAMA_MODEL=llama3.2

# MinIO
MINIO_HOST=localhost
MINIO_PORT=9000
MINIO_ACCESS_KEY=stepup
MINIO_SECRET_KEY=your-minio-password

# LiveKit (self-hosted video)
LIVEKIT_URL=wss://livekit.yourserver.com
LIVEKIT_API_KEY=your-key
LIVEKIT_API_SECRET=your-secret
```

---

## PART 10 — FINAL COST SUMMARY

```
┌─────────────────────────────────────────────────────────┐
│                  StepUp COMMUNICATION COSTS               │
├──────────────────────────┬──────────────────────────────┤
│ Component                │ Cost                         │
├──────────────────────────┼──────────────────────────────┤
│ Nodemailer (npm)         │ FREE                         │
│ Postal (self-hosted)     │ FREE software + server cost  │
│ Hetzner VPS (mail+all)   │ ~€7-15/month                 │
│ Evolution API            │ FREE                         │
│ Android SMS Gateway      │ FREE software                │
│ Old Android phone        │ ₹1,000-3,000 one-time        │
│ SIM card (Jio unlimited) │ ₹99/month per phone          │
│ BullMQ + Redis           │ FREE                         │
│ MinIO                    │ FREE self-hosted             │
│ LiveKit (self-hosted)    │ FREE                         │
│ Ollama + Llama3          │ FREE                         │
├──────────────────────────┼──────────────────────────────┤
│ TOTAL monthly            │ ~€15-20/month ($20-25)       │
│ TOTAL one-time hardware  │ ₹1,000-3,000                 │
└──────────────────────────┴──────────────────────────────┘

Customer costs (not StepUp):
- Email: Uses their own Gmail/SMTP = FREE
- SMS (Fast2SMS): ₹0.10/SMS (their account, their cost)
- WhatsApp (Meta API): 1000 free convos/month, then ₹0.58/convo
- Payments: 2% per transaction (Razorpay, no way around this)
```

---

## QUICK REFERENCE — Which Package to Install for What

```bash
# Email sending
npm install nodemailer @types/nodemailer

# IMAP inbox sync (for Mail app)
npm install imapflow

# SMS — no npm needed, just HTTP fetch to provider API

# WhatsApp — Evolution API is separate service (Docker)
# OR directly use Baileys (risky):
npm install @whiskeysockets/baileys

# Real-time
npm install socket.io socket.io-client

# File storage
npm install minio

# Queue/workers
npm install bullmq ioredis

# Video
npm install livekit-server-sdk

# AI (Ollama)
npm install ollama

# PDF generation
npm install puppeteer

# Excel generation
npm install exceljs

# Encryption
# Built into Node.js — no package needed (use crypto module)
```

---

*Last updated: 2026-03-19*
*Written for StepUp developers — read before building any communication feature*
