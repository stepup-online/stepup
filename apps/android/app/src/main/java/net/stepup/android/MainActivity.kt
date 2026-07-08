package net.stepup.android
// Foundational scaffolding: Android WebView Wrapper

import android.annotation.SuppressLint
import android.content.Intent
import android.graphics.Bitmap
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.widget.Toast
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.webkit.WebSettingsCompat
import androidx.webkit.WebViewFeature
import net.stepup.android.databinding.ActivityMainBinding

class MainActivity : AppCompatActivity() {
    private lateinit var binding: ActivityMainBinding
    private var selectedPdfUris: List<Uri> = emptyList()
    private val pdfPicker =
        registerForActivityResult(ActivityResultContracts.OpenMultipleDocuments()) { uris ->
            if (uris.isNullOrEmpty()) return@registerForActivityResult
            selectedPdfUris = uris
            updatePdfSelectionSummary()
        }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)

        configureWebView(binding.webView)
        configureTokenEntry()

        onBackPressedDispatcher.addCallback(
            this,
            object : OnBackPressedCallback(true) {
                override fun handleOnBackPressed() {
                    if (binding.webView.canGoBack()) {
                        binding.webView.goBack()
                    } else {
                        finish()
                    }
                }
            }
        )

        val requestedUrl = intent?.dataString
        if (requestedUrl != null) {
            showWebView(requestedUrl)
        } else if (BuildConfig.NATIVE_MODE != "web") {
            showNativeMode()
        } else if (BuildConfig.REQUIRES_TOKEN_INPUT) {
            showTokenPrompt()
        } else {
            showWebView(buildAppUrl())
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        val requestedUrl = intent.dataString ?: return
        showWebView(requestedUrl)
    }

    override fun onDestroy() {
        binding.webView.destroy()
        super.onDestroy()
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun configureWebView(webView: WebView) {
        with(webView.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            cacheMode = WebSettings.LOAD_DEFAULT
            mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
            builtInZoomControls = false
            displayZoomControls = false
            mediaPlaybackRequiresUserGesture = false
        }

        if (WebViewFeature.isFeatureSupported(WebViewFeature.ALGORITHMIC_DARKENING)) {
            WebSettingsCompat.setAlgorithmicDarkeningAllowed(webView.settings, true)
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView?, newProgress: Int) {
                binding.progressBar.progress = newProgress
                binding.progressBar.visibility = if (newProgress in 1..99) View.VISIBLE else View.GONE
            }
        }

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                val uri = request?.url ?: return false
                return if (isInternalUrl(uri)) {
                    false
                } else {
                    startActivity(Intent(Intent.ACTION_VIEW, uri))
                    true
                }
            }

            override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
                super.onPageStarted(view, url, favicon)
                binding.progressBar.visibility = View.VISIBLE
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                binding.progressBar.visibility = View.GONE
            }
        }
    }

    private fun buildAppUrl(): String = "${BuildConfig.BASE_URL}${BuildConfig.START_PATH}"

    private fun configureTokenEntry() {
        binding.tokenLabel.text = BuildConfig.TOKEN_LABEL
        val hasSecondaryInput = BuildConfig.SECONDARY_QUERY_KEY.isNotBlank()
        binding.secondaryLabel.text = BuildConfig.SECONDARY_LABEL
        binding.secondaryInput.visibility = if (hasSecondaryInput) View.VISIBLE else View.GONE
        binding.secondaryLabel.visibility = if (hasSecondaryInput) View.VISIBLE else View.GONE

        binding.openButton.setOnClickListener {
            val token = binding.tokenInput.text?.toString()?.trim().orEmpty().trim('/')
            if (token.isBlank()) {
                Toast.makeText(this, "Enter ${BuildConfig.TOKEN_LABEL.lowercase()}", Toast.LENGTH_SHORT).show()
                return@setOnClickListener
            }

            val secondaryValue = binding.secondaryInput.text?.toString()?.trim().orEmpty()
            if (hasSecondaryInput && secondaryValue.isBlank()) {
                Toast.makeText(this, "Enter ${BuildConfig.SECONDARY_LABEL.lowercase()}", Toast.LENGTH_SHORT).show()
                return@setOnClickListener
            }

            val baseUrl = if (BuildConfig.USE_RAW_ROUTE_INPUT) {
                buildRawInputUrl(token)
            } else {
                "${buildAppUrl()}/$token"
            }
            val finalUrl = if (hasSecondaryInput) {
                if (BuildConfig.USE_RAW_ROUTE_INPUT && BuildConfig.SECONDARY_QUERY_KEY == "query") {
                    appendRawQuery(baseUrl, secondaryValue)
                } else {
                    "$baseUrl?${BuildConfig.SECONDARY_QUERY_KEY}=${Uri.encode(secondaryValue)}"
                }
            } else {
                baseUrl
            }

            showWebView(finalUrl)
        }
    }

    private fun showTokenPrompt() {
        binding.nativePanel.visibility = View.GONE
        binding.tokenPrompt.visibility = View.VISIBLE
        binding.webView.visibility = View.GONE
    }

    private fun showWebView(url: String) {
        binding.nativePanel.visibility = View.GONE
        binding.tokenPrompt.visibility = View.GONE
        binding.webView.visibility = View.VISIBLE
        binding.webView.loadUrl(url)
    }

    private fun showNativeMode() {
        binding.webView.visibility = View.GONE
        binding.tokenPrompt.visibility = View.GONE
        binding.nativePanel.visibility = View.VISIBLE
        binding.nativeMeta.visibility = View.GONE
        binding.nativeSelectFiles.visibility = View.GONE

        when (BuildConfig.NATIVE_MODE) {
            "home" -> configureNativePanel(
                "StepUp Native",
                "Native-first launch surfaces for the apps that are reasonable to keep native on mobile.",
                listOf(
                    "Docs" to "/workspace/documents",
                    "PDF Tools" to "/workspace/documents",
                    "Sheet" to "/workspace/sheet",
                    "Slides" to "/workspace/show",
                    "Sign" to "/workspace/sign",
                    "Mail" to "/workspace/mail"
                )
            )

            "docs_hub" -> configureNativePanel(
                "Docs Hub",
                "Native entry screen for document work. Heavy editing still falls back to the web editor.",
                listOf(
                    "Open Documents" to "/workspace/documents",
                    "DOCX Editor" to "/workspace/documents",
                    "PDF to Word" to "/workspace/documents",
                    "Word to PDF" to "/workspace/documents",
                    "Scan to PDF" to "/workspace/documents",
                    "Writer" to "/workspace/writer"
                )
            )

            "pdf_tools" -> configureNativePanel(
                "PDF Tools",
                "Native launcher for common PDF workflows while heavy processing stays web or backend-driven.",
                listOf(
                    "Merge PDF" to "/workspace/documents?tool=merge",
                    "Split PDF" to "/workspace/documents?tool=split",
                    "Compress PDF" to "/workspace/documents?tool=compress",
                    "Organize PDF" to "/workspace/documents?tool=organize",
                    "OCR PDF" to "/workspace/documents?tool=ocr",
                    "Sign PDF" to "/workspace/sign?tool=sign-pdf"
                )
            ).also {
                configurePdfToolsNativeExtras()
            }

            "sheet_hub" -> configureNativePanel(
                "Sheet Hub",
                "Spreadsheet launcher with native entry points and web fallback for the full grid engine.",
                listOf(
                    "Open Sheet" to "/workspace/sheet",
                    "Excel to PDF" to "/workspace/sheet",
                    "PDF to Excel" to "/workspace/sheet",
                    "Tables" to "/workspace/tables",
                    "Reports" to "/workspace/reports",
                    "Docs" to "/workspace/documents"
                )
            )

            "slides_hub" -> configureNativePanel(
                "Slides Hub",
                "Presentation launcher with native navigation and web fallback for the editor.",
                listOf(
                    "Open Slides" to "/workspace/show",
                    "PDF to PowerPoint" to "/workspace/show",
                    "PowerPoint to PDF" to "/workspace/show",
                    "Writer" to "/workspace/writer",
                    "Sheet" to "/workspace/sheet",
                    "Docs" to "/workspace/documents"
                )
            )

            "sign_hub" -> configureNativePanel(
                "Sign Hub",
                "Signature-focused mobile entry points with the full workflow still available on the web.",
                listOf(
                    "Open Sign" to "/workspace/sign",
                    "Sign PDF" to "/workspace/sign",
                    "Request Signature" to "/workspace/sign",
                    "Documents" to "/workspace/documents",
                    "Writer" to "/workspace/writer",
                    "Support" to "/support"
                )
            )
        }
    }

    private fun configureNativePanel(
        title: String,
        subtitle: String,
        actions: List<Pair<String, String>>
    ) {
        binding.nativeTitle.text = title
        binding.nativeSubtitle.text = subtitle

        val buttons = listOf(
            binding.nativeAction1,
            binding.nativeAction2,
            binding.nativeAction3,
            binding.nativeAction4,
            binding.nativeAction5,
            binding.nativeAction6
        )

        buttons.forEach { it.visibility = View.GONE }

        actions.take(buttons.size).forEachIndexed { index, action ->
            buttons[index].apply {
                visibility = View.VISIBLE
                text = action.first
                setOnClickListener {
                    if (BuildConfig.NATIVE_MODE == "pdf_tools" && selectedPdfUris.isEmpty()) {
                        Toast.makeText(this@MainActivity, "Pick one or more PDF files first", Toast.LENGTH_SHORT).show()
                        return@setOnClickListener
                    }

                    val targetUrl = if (BuildConfig.NATIVE_MODE == "pdf_tools") {
                        "${BuildConfig.BASE_URL}${action.second}&selected=${selectedPdfUris.size}"
                    } else {
                        "${BuildConfig.BASE_URL}${action.second}"
                    }
                    showWebView(targetUrl)
                }
            }
        }
    }

    private fun configurePdfToolsNativeExtras() {
        binding.nativeSelectFiles.visibility = View.VISIBLE
        binding.nativeMeta.visibility = View.VISIBLE
        binding.nativeSelectFiles.text = "Pick PDF Files"
        binding.nativeSelectFiles.setOnClickListener {
            pdfPicker.launch(arrayOf("application/pdf"))
        }
        updatePdfSelectionSummary()
    }

    private fun updatePdfSelectionSummary() {
        binding.nativeMeta.text = if (selectedPdfUris.isEmpty()) {
            "No PDF files selected yet. Pick local files first, then choose Merge, Split, Compress, Organize, OCR, or Sign."
        } else {
            "Selected ${selectedPdfUris.size} PDF file(s).\n" +
                selectedPdfUris.take(3).joinToString("\n") { uri ->
                    uri.lastPathSegment?.substringAfterLast('/') ?: uri.toString()
                } +
                if (selectedPdfUris.size > 3) "\n+ ${selectedPdfUris.size - 3} more" else ""
        }
    }

    private fun buildRawInputUrl(input: String): String {
        if (BuildConfig.APPLICATION_ID.contains(".appslugexplorer")) {
            val normalizedSlug = input.trim().trim('/')
            return "${BuildConfig.BASE_URL}/$normalizedSlug"
        }

        if (input.startsWith("http://") || input.startsWith("https://")) {
            return input
        }

        val normalized = if (input.startsWith("/")) input else "/$input"
        return "${BuildConfig.BASE_URL}$normalized"
    }

    private fun appendRawQuery(baseUrl: String, query: String): String {
        val normalized = query.removePrefix("?")
        if (normalized.isBlank()) return baseUrl
        return if (baseUrl.contains("?")) "$baseUrl&$normalized" else "$baseUrl?$normalized"
    }

    private fun isInternalUrl(uri: Uri): Boolean {
        val baseUri = Uri.parse(BuildConfig.BASE_URL)
        return uri.scheme == baseUri.scheme && uri.host == baseUri.host
    }
}
