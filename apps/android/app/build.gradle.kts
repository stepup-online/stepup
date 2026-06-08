import com.android.build.api.dsl.ApplicationProductFlavor

plugins {
    id("com.android.application")
    kotlin("android")
}

data class ProductApp(
    val flavorName: String,
    val applicationIdSuffix: String,
    val appName: String,
    val routePath: String,
    val requiresTokenInput: Boolean = false,
    val tokenLabel: String = "Token",
    val secondaryQueryKey: String? = null,
    val secondaryLabel: String = "Value",
    val useRawRouteInput: Boolean = false,
    val nativeMode: String = "web",
    val hostName: String = "stepup-online.net"
)

fun ApplicationProductFlavor.applyProduct(app: ProductApp) {
    dimension = "product"
    applicationIdSuffix = app.applicationIdSuffix
    versionNameSuffix = app.applicationIdSuffix
    manifestPlaceholders["appName"] = app.appName
    manifestPlaceholders["hostName"] = app.hostName
    manifestPlaceholders["routePathPrefix"] = app.routePath
    buildConfigField("String", "START_PATH", "\"${app.routePath}\"")
    buildConfigField("boolean", "REQUIRES_TOKEN_INPUT", app.requiresTokenInput.toString())
    buildConfigField("String", "TOKEN_LABEL", "\"${app.tokenLabel}\"")
    buildConfigField("String", "SECONDARY_QUERY_KEY", "\"${app.secondaryQueryKey ?: ""}\"")
    buildConfigField("String", "SECONDARY_LABEL", "\"${app.secondaryLabel}\"")
    buildConfigField("boolean", "USE_RAW_ROUTE_INPUT", app.useRawRouteInput.toString())
    buildConfigField("String", "NATIVE_MODE", "\"${app.nativeMode}\"")
}

val productApps = listOf(
    ProductApp("home", ".home", "StepUp Home", "/", nativeMode = "home"),
    ProductApp("about", ".about", "StepUp About", "/about"),
    ProductApp("adminads", ".adminads", "StepUp Admin Ads", "/admin/ads"),
    ProductApp("adminconsole", ".adminconsole", "StepUp Admin Console", "/workspace/admin-console"),
    ProductApp("analytics", ".analytics", "StepUp Analytics", "/workspace/analytics"),
    ProductApp("appraisals", ".appraisals", "StepUp Appraisals", "/workspace/appraisals"),
    ProductApp("assist", ".assist", "StepUp Assist", "/workspace/assist"),
    ProductApp("attendance", ".attendance", "StepUp Attendance", "/workspace/attendance"),
    ProductApp("automate", ".automate", "StepUp Automate", "/workspace/automate"),
    ProductApp("atma", ".atma", "StepUp ATMA", "/workspace/atma"),
    ProductApp("advertiser", ".advertiser", "StepUp Advertiser", "/advertiser"),
    ProductApp("advertisercreatead", ".advertisercreatead", "StepUp Advertiser Create Ad", "/advertiser/create-ad"),
    ProductApp("advertiserdashboard", ".advertiserdashboard", "StepUp Advertiser Dashboard", "/advertiser/dashboard"),
    ProductApp("analyticspublic", ".analyticspublic", "StepUp Analytics Public", "/analytics"),
    ProductApp("mail", ".mail", "StepUp Mail", "/workspace/mail"),
    ProductApp("bankrecon", ".bankrecon", "StepUp Bank Reconciliation", "/workspace/bank-recon"),
    ProductApp("billing", ".billing", "StepUp Billing", "/workspace/billing"),
    ProductApp("blog", ".blog", "StepUp Blog", "/blog"),
    ProductApp("bloggstformat", ".bloggstformat", "StepUp GST Invoice Format", "/blog/gst-invoice-format-india"),
    ProductApp("bloghowtogst", ".bloghowtogst", "StepUp GST Invoice Guide", "/blog/how-to-create-gst-invoice"),
    ProductApp("booking", ".booking", "StepUp Booking", "/booking"),
    ProductApp("books", ".books", "StepUp Books", "/workspace/books"),
    ProductApp("browser", ".browser", "StepUp Browser", "/browser"),
    ProductApp("budget", ".budget", "StepUp Budget", "/workspace/budget"),
    ProductApp("build", ".build", "StepUp Build", "/workspace/build"),
    ProductApp("buildpublic", ".buildpublic", "StepUp Build Public", "/build"),
    ProductApp("cafirm", ".cafirm", "StepUp CA Firm", "/workspace/ca-firm"),
    ProductApp("calendar", ".calendar", "StepUp Calendar", "/workspace/calendar"),
    ProductApp("campaigns", ".campaigns", "StepUp Campaigns", "/workspace/campaigns"),
    ProductApp("careers", ".careers", "StepUp Careers", "/careers"),
    ProductApp("chat", ".chat", "StepUp Chat", "/workspace/chat"),
    ProductApp("checkout", ".checkout", "StepUp Checkout", "/workspace/checkout"),
    ProductApp("checkoutinvoice", ".checkoutinvoice", "StepUp Checkout Invoice", "/checkout/invoice"),
    ProductApp("checkoutpublic", ".checkoutpublic", "StepUp Checkout Public", "/checkout"),
    ProductApp("clinic", ".clinic", "StepUp Clinic", "/workspace/clinic"),
    ProductApp("construction", ".construction", "StepUp Construction", "/workspace/construction"),
    ProductApp("connect", ".connect", "StepUp Connect", "/connect"),
    ProductApp("contact", ".contact", "StepUp Contact", "/contact"),
    ProductApp("contracts", ".contracts", "StepUp Contracts", "/contracts"),
    ProductApp("desk", ".desk", "StepUp Desk", "/workspace/desk"),
    ProductApp("directory", ".directory", "StepUp Directory", "/workspace/directory"),
    ProductApp("docs", ".docs", "StepUp Docs", "/docs"),
    ProductApp("docseditor", ".docseditor", "StepUp Docs Editor", "/workspace/documents", nativeMode = "docs_hub"),
    ProductApp("docxeditor", ".docxeditor", "StepUp DOCX Editor", "/workspace/documents", nativeMode = "docs_hub"),
    ProductApp("pdftools", ".pdftools", "StepUp PDF Tools", "/workspace/documents", nativeMode = "pdf_tools"),
    ProductApp("pdfmerge", ".pdfmerge", "StepUp Merge PDF", "/workspace/documents"),
    ProductApp("pdfsplit", ".pdfsplit", "StepUp Split PDF", "/workspace/documents"),
    ProductApp("pdfcompress", ".pdfcompress", "StepUp Compress PDF", "/workspace/documents"),
    ProductApp("pdftoword", ".pdftoword", "StepUp PDF to Word", "/workspace/documents"),
    ProductApp("wordtopdf", ".wordtopdf", "StepUp Word to PDF", "/workspace/documents"),
    ProductApp("pdfsign", ".pdfsign", "StepUp Sign PDF", "/workspace/sign", nativeMode = "sign_hub"),
    ProductApp("pdfwatermark", ".pdfwatermark", "StepUp Watermark PDF", "/workspace/documents"),
    ProductApp("pdforganize", ".pdforganize", "StepUp Organize PDF", "/workspace/documents"),
    ProductApp("pdfocr", ".pdfocr", "StepUp OCR PDF", "/workspace/documents"),
    ProductApp("pdfscan", ".pdfscan", "StepUp Scan to PDF", "/workspace/documents"),
    ProductApp("sheeteditor", ".sheeteditor", "StepUp Sheet Editor", "/workspace/sheet", nativeMode = "sheet_hub"),
    ProductApp("exceltopdf", ".exceltopdf", "StepUp Excel to PDF", "/workspace/sheet"),
    ProductApp("pdftoexcel", ".pdftoexcel", "StepUp PDF to Excel", "/workspace/sheet"),
    ProductApp("slideshow", ".slideshow", "StepUp Slides", "/workspace/show", nativeMode = "slides_hub"),
    ProductApp("powerpointtopdf", ".powerpointtopdf", "StepUp PowerPoint to PDF", "/workspace/show"),
    ProductApp("pdftopowerpoint", ".pdftopowerpoint", "StepUp PDF to PowerPoint", "/workspace/show"),
    ProductApp("documents", ".documents", "StepUp Documents", "/workspace/documents"),
    ProductApp("events", ".events", "StepUp Events", "/workspace/events"),
    ProductApp("fieldservice", ".fieldservice", "StepUp Field Service", "/workspace/field-service"),
    ProductApp("flow", ".flow", "StepUp Flow", "/workspace/flow"),
    ProductApp("gst", ".gst", "StepUp GST", "/workspace/gst"),
    ProductApp("gstinvoice", ".gstinvoice", "StepUp GST Invoice", "/gst-invoice"),
    ProductApp("gym", ".gym", "StepUp Gym", "/workspace/gym"),
    ProductApp("hospital", ".hospital", "StepUp Hospital", "/workspace/hospital"),
    ProductApp("hotel", ".hotel", "StepUp Hotel", "/workspace/hotel"),
    ProductApp("help", ".help", "StepUp Help", "/help"),
    ProductApp("routeexplorer", ".routeexplorer", "StepUp Route Explorer", "", true, "Route path", null, "Value", true),
    ProductApp("queryexplorer", ".queryexplorer", "StepUp Query Explorer", "", true, "Route path", "query", "Query string", true),
    ProductApp("urllauncher", ".urllauncher", "StepUp URL Launcher", "", true, "Full StepUp URL", null, "Value", true),
    ProductApp("workspaceexplorer", ".workspaceexplorer", "StepUp Workspace Explorer", "/workspace", true, "Workspace slug"),
    ProductApp("supportexplorer", ".supportexplorer", "StepUp Support Explorer", "/support", true, "Support path segment"),
    ProductApp("blogexplorer", ".blogexplorer", "StepUp Blog Explorer", "/blog", true, "Blog article slug"),
    ProductApp("appslugexplorer", ".appslugexplorer", "StepUp App Slug Explorer", "", true, "App slug", null, "Value", true),
    ProductApp("helparticle", ".helparticle", "StepUp Help Article", "/help", true, "Article slug"),
    ProductApp("hr", ".hr", "StepUp HR", "/workspace/hr"),
    ProductApp("hrcore", ".hrcore", "StepUp HR Core", "/hr-core"),
    ProductApp("hsncodes", ".hsncodes", "StepUp HSN Codes", "/hsn-codes"),
    ProductApp("reports", ".reports", "StepUp Reports", "/workspace/reports"),
    ProductApp("inventory", ".inventory", "StepUp Inventory", "/workspace/inventory"),
    ProductApp("invoicing", ".invoicing", "StepUp Invoicing", "/workspace/invoicing"),
    ProductApp("knowledgebase", ".knowledgebase", "StepUp Knowledge Base", "/workspace/knowledge-base"),
    ProductApp("landingpage", ".landingpage", "StepUp Landing Page", "/workspace/landing-page"),
    ProductApp("landingpublic", ".landingpublic", "StepUp Landing Public", "/landing"),
    ProductApp("landingexplorer", ".landingexplorer", "StepUp Landing Explorer", "/landing", true, "Landing slug"),
    ProductApp("landingtenantpreview", ".landingtenantpreview", "StepUp Landing Preview", "/landing", true, "Landing slug", "tenant", "Tenant slug"),
    ProductApp("learning", ".learning", "StepUp Learning", "/workspace/learning"),
    ProductApp("leave", ".leave", "StepUp Leave", "/workspace/leave"),
    ProductApp("lens", ".lens", "StepUp Lens", "/lens"),
    ProductApp("livechatpublic", ".livechatpublic", "StepUp Live Chat Public", "/live-chat"),
    ProductApp("livechat", ".livechat", "StepUp Live Chat", "/workspace/live-chat"),
    ProductApp("login", ".login", "StepUp Login", "/login"),
    ProductApp("manufacturing", ".manufacturing", "StepUp Manufacturing", "/workspace/manufacturing"),
    ProductApp("meet", ".meet", "StepUp Meet", "/workspace/meet"),
    ProductApp("mobile", ".mobile", "StepUp Mobile", "/workspace/mobile"),
    ProductApp("mcpserver", ".mcpserver", "StepUp MCP Server", "/mcp-server"),
    ProductApp("music", ".music", "StepUp Music", "/workspace/music"),
    ProductApp("notebookpublic", ".notebookpublic", "StepUp Notebook Public", "/notebook"),
    ProductApp("notebook", ".notebook", "StepUp Notebook", "/workspace/notebook"),
    ProductApp("partners", ".partners", "StepUp Partners", "/partners"),
    ProductApp("pagesense", ".pagesense", "StepUp Page Sense", "/workspace/page-sense"),
    ProductApp("payroll", ".payroll", "StepUp Payroll", "/workspace/payroll"),
    ProductApp("platform", ".platform", "StepUp Platform", "/platform"),
    ProductApp("pocket", ".pocket", "StepUp Pocket", "/pocket"),
    ProductApp("press", ".press", "StepUp Press", "/press"),
    ProductApp("pricing", ".pricing", "StepUp Pricing", "/pricing"),
    ProductApp("progress", ".progress", "StepUp Progress", "/workspace/progress"),
    ProductApp("projects", ".projects", "StepUp Projects", "/workspace/projects"),
    ProductApp("privacy", ".privacy", "StepUp Privacy", "/privacy"),
    ProductApp("pulse", ".pulse", "StepUp Pulse", "/workspace/pulse"),
    ProductApp("purchase", ".purchase", "StepUp Purchase", "/workspace/purchase"),
    ProductApp("quality", ".quality", "StepUp Quality", "/workspace/quality"),
    ProductApp("realestate", ".realestate", "StepUp Real Estate", "/workspace/real-estate"),
    ProductApp("recruit", ".recruit", "StepUp Recruit", "/workspace/recruit"),
    ProductApp("referrals", ".referrals", "StepUp Referrals", "/referrals"),
    ProductApp("reportspublic", ".reportspublic", "StepUp Reports Public", "/reports"),
    ProductApp("reportsshared", ".reportsshared", "StepUp Reports Shared", "/reports/shared"),
    ProductApp("reportsshareexplorer", ".reportsshareexplorer", "StepUp Report Share Explorer", "/reports/shared", true, "Share token"),
    ProductApp("restaurant", ".restaurant", "StepUp Restaurant", "/workspace/restaurant"),
    ProductApp("salon", ".salon", "StepUp Salon", "/workspace/salon"),
    ProductApp("school", ".school", "StepUp School", "/workspace/school"),
    ProductApp("search", ".search", "StepUp Search", "/workspace/search"),
    ProductApp("security", ".security", "StepUp Security", "/security"),
    ProductApp("settings", ".settings", "StepUp Settings", "/workspace/settings"),
    ProductApp("sheet", ".sheet", "StepUp Sheet", "/workspace/sheet"),
    ProductApp("show", ".show", "StepUp Show", "/workspace/show"),
    ProductApp("sign", ".sign", "StepUp Sign", "/workspace/sign"),
    ProductApp("signup", ".signup", "StepUp Signup", "/signup"),
    ProductApp("sites", ".sites", "StepUp Sites", "/workspace/sites"),
    ProductApp("smswhatsapp", ".smswhatsapp", "StepUp SMS & WhatsApp", "/workspace/sms-whatsapp"),
    ProductApp("socialmedia", ".socialmedia", "StepUp Social Media", "/workspace/social-media"),
    ProductApp("space", ".space", "StepUp Space", "/workspace/space"),
    ProductApp("spend", ".spend", "StepUp Spend", "/workspace/spend"),
    ProductApp("store", ".store", "StepUp Store", "/store"),
    ProductApp("studio", ".studio", "StepUp Studio", "/workspace/studio"),
    ProductApp("support", ".support", "StepUp Support", "/support"),
    ProductApp("supportfeedback", ".supportfeedback", "StepUp Support Feedback", "/support/feedback"),
    ProductApp("supportfieldservice", ".supportfieldservice", "StepUp Support Field Service", "/support/field-service"),
    ProductApp("supportticket", ".supportticket", "StepUp Support Ticket", "/support/ticket"),
    ProductApp("supporttickettoken", ".supporttickettoken", "StepUp Support Ticket Tracker", "/support/ticket", true, "Ticket token"),
    ProductApp("supportfeedbacktoken", ".supportfeedbacktoken", "StepUp Feedback Tracker", "/support/feedback", true, "Feedback ticket ID"),
    ProductApp("supportworkordertoken", ".supportworkordertoken", "StepUp Work Order Tracker", "/support/field-service", true, "Work order token"),
    ProductApp("surveypublic", ".surveypublic", "StepUp Survey Public", "/survey"),
    ProductApp("survey", ".survey", "StepUp Survey", "/workspace/survey"),
    ProductApp("surveytoken", ".surveytoken", "StepUp Survey Response", "/survey", true, "Survey token"),
    ProductApp("tables", ".tables", "StepUp Tables", "/workspace/tables"),
    ProductApp("terms", ".terms", "StepUp Terms", "/terms"),
    ProductApp("timesheets", ".timesheets", "StepUp Timesheets", "/workspace/timesheets"),
    ProductApp("todo", ".todo", "StepUp Todo", "/workspace/todo"),
    ProductApp("vault", ".vault", "StepUp Vault", "/workspace/vault"),
    ProductApp("voice", ".voice", "StepUp Voice", "/workspace/voice"),
    ProductApp("analyticsshareexplorer", ".analyticsshareexplorer", "StepUp Analytics Share Explorer", "/analytics", true, "Share token"),
    ProductApp("webinarpublic", ".webinarpublic", "StepUp Webinar Public", "/webinar"),
    ProductApp("webinarslug", ".webinarslug", "StepUp Webinar Room", "/webinar", true, "Webinar slug"),
    ProductApp("webinar", ".webinar", "StepUp Webinar", "/workspace/webinar"),
    ProductApp("websitebuilder", ".websitebuilder", "StepUp Website Builder", "/website-builder"),
    ProductApp("writershareexplorer", ".writershareexplorer", "StepUp Writer Share Explorer", "/writer", true, "Share token"),
    ProductApp("checkoutlink", ".checkoutlink", "StepUp Payment Link", "/checkout", true, "Checkout ID"),
    ProductApp("checkoutinvoicetoken", ".checkoutinvoicetoken", "StepUp Invoice Checkout", "/checkout/invoice", true, "Invoice token"),
    ProductApp("analyticsshare", ".analyticsshare", "StepUp Analytics Share", "/analytics", true, "Share token"),
    ProductApp("reportssharetoken", ".reportssharetoken", "StepUp Report Access", "/reports/shared", true, "Share token"),
    ProductApp("writershare", ".writershare", "StepUp Writer Share", "/writer", true, "Share token"),
    ProductApp("writerpublic", ".writerpublic", "StepUp Writer Public", "/writer"),
    ProductApp("writer", ".writer", "StepUp Writer", "/workspace/writer")
)

android {
    namespace = "net.stepup.android"
    compileSdk = 34

    defaultConfig {
        applicationId = "net.stepup.android"
        minSdk = 24
        targetSdk = 34
        versionCode = 1
        versionName = "1.0.0"

        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"

        val baseUrl = (project.findProperty("stepupBaseUrl") as String?)?.trim()?.trimEnd('/')
            ?: "https://stepup-online.net"
        buildConfigField("String", "BASE_URL", "\"$baseUrl\"")
    }

    buildFeatures {
        buildConfig = true
        viewBinding = true
    }

    flavorDimensions += "product"

    productFlavors {
        productApps.forEach { app ->
            create(app.flavorName) {
                applyProduct(app)
            }
        }
    }

    buildTypes {
        getByName("debug") {
            applicationIdSuffix = ".debug"
        }

        getByName("release") {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("com.google.android.material:material:1.12.0")
    implementation("androidx.activity:activity-ktx:1.9.1")
    implementation("androidx.webkit:webkit:1.11.0")
}
