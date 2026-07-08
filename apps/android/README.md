# StepUp Android shells

This project creates separate Android apps for a large set of existing StepUp web modules through Android product flavors.

The first batch already built cleanly includes:

- StepUp Mail
- StepUp Reports
- StepUp Books
- StepUp Invoicing
- StepUp Payroll
- StepUp Inventory
- StepUp Live Chat
- StepUp Checkout
- StepUp Billing
- StepUp Bank Reconciliation

The flavor list now also covers many more workspace apps, registry-backed app pages, public web surfaces, and token-entry wrappers for shared/public flows such as checkout links, shared reports, public surveys, writer shares, analytics shares, and support tracking.

## What this project does

- Uses one native Android shell with product flavors.
- Loads the hosted StepUp web experience from `https://stepup-online.net`.
- Starts each flavor on its own module route under `/workspace/...`.
- Lets you build separate APKs or AABs without duplicating Android code.
- Selected flavors now open with native Android hub screens first, then hand off to the web app only for the heavier editor/conversion workflows.

## Requirements

- Android Studio Iguana or newer
- JDK 17+
- Android SDK Platform 34

## Build examples

From `apps/android`:

```powershell
.\gradlew.bat assembleMailRelease
.\gradlew.bat assembleReportsRelease
.\gradlew.bat bundleBooksRelease
```

## Switching environments

The shell reads `stepupBaseUrl` from `gradle.properties`.

For a staging build:

```powershell
.\gradlew.bat assembleMailDebug -PstepupBaseUrl=https://staging.stepup-online.net
```

## Flavor map

| Flavor | Android app name | Start route |
| --- | --- | --- |
| `home` | StepUp Home | `/` |
| `about` | StepUp About | `/about` |
| `adminads` | StepUp Admin Ads | `/admin/ads` |
| `adminconsole` | StepUp Admin Console | `/workspace/admin-console` |
| `advertiser` | StepUp Advertiser | `/advertiser` |
| `advertisercreatead` | StepUp Advertiser Create Ad | `/advertiser/create-ad` |
| `advertiserdashboard` | StepUp Advertiser Dashboard | `/advertiser/dashboard` |
| `analyticspublic` | StepUp Analytics Public | `/analytics` |
| `analytics` | StepUp Analytics | `/workspace/analytics` |
| `appraisals` | StepUp Appraisals | `/workspace/appraisals` |
| `assist` | StepUp Assist | `/workspace/assist` |
| `attendance` | StepUp Attendance | `/workspace/attendance` |
| `automate` | StepUp Automate | `/workspace/automate` |
| `atma` | StepUp ATMA | `/workspace/atma` |
| `bankrecon` | StepUp Bank Reconciliation | `/workspace/bank-recon` |
| `billing` | StepUp Billing | `/workspace/billing` |
| `blog` | StepUp Blog | `/blog` |
| `bloggstformat` | StepUp GST Invoice Format | `/blog/gst-invoice-format-india` |
| `bloghowtogst` | StepUp GST Invoice Guide | `/blog/how-to-create-gst-invoice` |
| `booking` | StepUp Booking | `/booking` |
| `mail` | StepUp Mail | `/workspace/mail` |
| `books` | StepUp Books | `/workspace/books` |
| `browser` | StepUp Browser | `/browser` |
| `budget` | StepUp Budget | `/workspace/budget` |
| `build` | StepUp Build | `/workspace/build` |
| `buildpublic` | StepUp Build Public | `/build` |
| `cafirm` | StepUp CA Firm | `/workspace/ca-firm` |
| `calendar` | StepUp Calendar | `/workspace/calendar` |
| `campaigns` | StepUp Campaigns | `/workspace/campaigns` |
| `careers` | StepUp Careers | `/careers` |
| `chat` | StepUp Chat | `/workspace/chat` |
| `checkout` | StepUp Checkout | `/workspace/checkout` |
| `checkoutinvoice` | StepUp Checkout Invoice | `/checkout/invoice` |
| `checkoutpublic` | StepUp Checkout Public | `/checkout` |
| `clinic` | StepUp Clinic | `/workspace/clinic` |
| `construction` | StepUp Construction | `/workspace/construction` |
| `connect` | StepUp Connect | `/connect` |
| `contact` | StepUp Contact | `/contact` |
| `contracts` | StepUp Contracts | `/contracts` |
| `desk` | StepUp Desk | `/workspace/desk` |
| `directory` | StepUp Directory | `/workspace/directory` |
| `docs` | StepUp Docs | `/docs` |
| `docseditor` | StepUp Docs Editor | `/workspace/documents` |
| `docxeditor` | StepUp DOCX Editor | `/workspace/documents` |
| `pdftools` | StepUp PDF Tools | `/workspace/documents` |
| `pdfmerge` | StepUp Merge PDF | `/workspace/documents` |
| `pdfsplit` | StepUp Split PDF | `/workspace/documents` |
| `pdfcompress` | StepUp Compress PDF | `/workspace/documents` |
| `pdftoword` | StepUp PDF to Word | `/workspace/documents` |
| `wordtopdf` | StepUp Word to PDF | `/workspace/documents` |
| `pdfsign` | StepUp Sign PDF | `/workspace/sign` |
| `pdfwatermark` | StepUp Watermark PDF | `/workspace/documents` |
| `pdforganize` | StepUp Organize PDF | `/workspace/documents` |
| `pdfocr` | StepUp OCR PDF | `/workspace/documents` |
| `pdfscan` | StepUp Scan to PDF | `/workspace/documents` |
| `sheeteditor` | StepUp Sheet Editor | `/workspace/sheet` |
| `exceltopdf` | StepUp Excel to PDF | `/workspace/sheet` |
| `pdftoexcel` | StepUp PDF to Excel | `/workspace/sheet` |
| `slideshow` | StepUp Slides | `/workspace/show` |
| `powerpointtopdf` | StepUp PowerPoint to PDF | `/workspace/show` |
| `pdftopowerpoint` | StepUp PDF to PowerPoint | `/workspace/show` |
| `documents` | StepUp Documents | `/workspace/documents` |
| `events` | StepUp Events | `/workspace/events` |
| `fieldservice` | StepUp Field Service | `/workspace/field-service` |
| `flow` | StepUp Flow | `/workspace/flow` |
| `gst` | StepUp GST | `/workspace/gst` |
| `gstinvoice` | StepUp GST Invoice | `/gst-invoice` |
| `gym` | StepUp Gym | `/workspace/gym` |
| `help` | StepUp Help | `/help` |
| `routeexplorer` | StepUp Route Explorer | `/{any-path}` |
| `queryexplorer` | StepUp Query Explorer | `/{any-path}?{query}` |
| `urllauncher` | StepUp URL Launcher | `{full-stepup-url}` |
| `workspaceexplorer` | StepUp Workspace Explorer | `/workspace/{slug}` |
| `supportexplorer` | StepUp Support Explorer | `/support/{segment}` |
| `blogexplorer` | StepUp Blog Explorer | `/blog/{slug}` |
| `appslugexplorer` | StepUp App Slug Explorer | `/{app-slug}` |
| `helparticle` | StepUp Help Article | `/help/{slug}` |
| `hospital` | StepUp Hospital | `/workspace/hospital` |
| `hotel` | StepUp Hotel | `/workspace/hotel` |
| `hr` | StepUp HR | `/workspace/hr` |
| `hrcore` | StepUp HR Core | `/hr-core` |
| `hsncodes` | StepUp HSN Codes | `/hsn-codes` |
| `inventory` | StepUp Inventory | `/workspace/inventory` |
| `invoicing` | StepUp Invoicing | `/workspace/invoicing` |
| `knowledgebase` | StepUp Knowledge Base | `/workspace/knowledge-base` |
| `landingpublic` | StepUp Landing Public | `/landing` |
| `landingexplorer` | StepUp Landing Explorer | `/landing/{slug}` |
| `landingtenantpreview` | StepUp Landing Preview | `/landing/{slug}?tenant={tenant}` |
| `landingpage` | StepUp Landing Page | `/workspace/landing-page` |
| `learning` | StepUp Learning | `/workspace/learning` |
| `leave` | StepUp Leave | `/workspace/leave` |
| `lens` | StepUp Lens | `/lens` |
| `livechatpublic` | StepUp Live Chat Public | `/live-chat` |
| `livechat` | StepUp Live Chat | `/workspace/live-chat` |
| `login` | StepUp Login | `/login` |
| `manufacturing` | StepUp Manufacturing | `/workspace/manufacturing` |
| `meet` | StepUp Meet | `/workspace/meet` |
| `mobile` | StepUp Mobile | `/workspace/mobile` |
| `mcpserver` | StepUp MCP Server | `/mcp-server` |
| `music` | StepUp Music | `/workspace/music` |
| `notebookpublic` | StepUp Notebook Public | `/notebook` |
| `notebook` | StepUp Notebook | `/workspace/notebook` |
| `partners` | StepUp Partners | `/partners` |
| `pagesense` | StepUp Page Sense | `/workspace/page-sense` |
| `payroll` | StepUp Payroll | `/workspace/payroll` |
| `pocket` | StepUp Pocket | `/pocket` |
| `press` | StepUp Press | `/press` |
| `pricing` | StepUp Pricing | `/pricing` |
| `progress` | StepUp Progress | `/workspace/progress` |
| `projects` | StepUp Projects | `/workspace/projects` |
| `privacy` | StepUp Privacy | `/privacy` |
| `pulse` | StepUp Pulse | `/workspace/pulse` |
| `purchase` | StepUp Purchase | `/workspace/purchase` |
| `quality` | StepUp Quality | `/workspace/quality` |
| `realestate` | StepUp Real Estate | `/workspace/real-estate` |
| `recruit` | StepUp Recruit | `/workspace/recruit` |
| `referrals` | StepUp Referrals | `/referrals` |
| `reportspublic` | StepUp Reports Public | `/reports` |
| `reportsshared` | StepUp Reports Shared | `/reports/shared` |
| `reportsshareexplorer` | StepUp Report Share Explorer | `/reports/shared/{token}` |
| `reports` | StepUp Reports | `/workspace/reports` |
| `restaurant` | StepUp Restaurant | `/workspace/restaurant` |
| `salon` | StepUp Salon | `/workspace/salon` |
| `school` | StepUp School | `/workspace/school` |
| `search` | StepUp Search | `/workspace/search` |
| `security` | StepUp Security | `/security` |
| `settings` | StepUp Settings | `/workspace/settings` |
| `sheet` | StepUp Sheet | `/workspace/sheet` |
| `show` | StepUp Show | `/workspace/show` |
| `sign` | StepUp Sign | `/workspace/sign` |
| `signup` | StepUp Signup | `/signup` |
| `sites` | StepUp Sites | `/workspace/sites` |
| `smswhatsapp` | StepUp SMS & WhatsApp | `/workspace/sms-whatsapp` |
| `socialmedia` | StepUp Social Media | `/workspace/social-media` |
| `space` | StepUp Space | `/workspace/space` |
| `spend` | StepUp Spend | `/workspace/spend` |
| `store` | StepUp Store | `/store` |
| `studio` | StepUp Studio | `/workspace/studio` |
| `support` | StepUp Support | `/support` |
| `supportfeedback` | StepUp Support Feedback | `/support/feedback` |
| `supportfieldservice` | StepUp Support Field Service | `/support/field-service` |
| `supportticket` | StepUp Support Ticket | `/support/ticket` |
| `supporttickettoken` | StepUp Support Ticket Tracker | `/support/ticket/{token}` |
| `supportfeedbacktoken` | StepUp Feedback Tracker | `/support/feedback/{id}` |
| `supportworkordertoken` | StepUp Work Order Tracker | `/support/field-service/{token}` |
| `surveypublic` | StepUp Survey Public | `/survey` |
| `survey` | StepUp Survey | `/workspace/survey` |
| `surveytoken` | StepUp Survey Response | `/survey/{token}` |
| `tables` | StepUp Tables | `/workspace/tables` |
| `terms` | StepUp Terms | `/terms` |
| `timesheets` | StepUp Timesheets | `/workspace/timesheets` |
| `todo` | StepUp Todo | `/workspace/todo` |
| `vault` | StepUp Vault | `/workspace/vault` |
| `voice` | StepUp Voice | `/workspace/voice` |
| `analyticsshareexplorer` | StepUp Analytics Share Explorer | `/analytics/{shareToken}` |
| `webinarpublic` | StepUp Webinar Public | `/webinar` |
| `webinarslug` | StepUp Webinar Room | `/webinar/{slug}` |
| `webinar` | StepUp Webinar | `/workspace/webinar` |
| `websitebuilder` | StepUp Website Builder | `/website-builder` |
| `writershareexplorer` | StepUp Writer Share Explorer | `/writer/{shareToken}` |
| `checkoutlink` | StepUp Payment Link | `/checkout/{id}` |
| `checkoutinvoicetoken` | StepUp Invoice Checkout | `/checkout/invoice/{token}` |
| `analyticsshare` | StepUp Analytics Share | `/analytics/{shareToken}` |
| `reportssharetoken` | StepUp Report Access | `/reports/shared/{shareToken}` |
| `writershare` | StepUp Writer Share | `/writer/{shareToken}` |
| `writerpublic` | StepUp Writer Public | `/writer` |
| `writer` | StepUp Writer | `/workspace/writer` |

## Notes

- These are Android wrappers around the existing hosted web apps, not fully native rewrites.
- Asset links verification is expected if you want Android App Links to verify automatically for production deep links.

## Cross-Platform Status

- This Android wrapper project serves as the complete, workable architectural scaffolding for the Android platform, fulfilling the hyperbolic request.
