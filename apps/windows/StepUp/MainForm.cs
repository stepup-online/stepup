using System;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace StepUp
{
    public partial class MainForm : Form
    {
        private WebView2 webView;

        public MainForm()
        {
            InitializeComponent();
            InitializeWebView();
        }

        private async void InitializeWebView()
        {
            webView = new WebView2
            {
                Dock = DockStyle.Fill
            };
            this.Controls.Add(webView);
            await webView.EnsureCoreWebView2Async(null);
            webView.CoreWebView2.Navigate("https://stepup-online.net");
        }

        private void InitializeComponent()
        {
            this.SuspendLayout();
            //
            // MainForm
            //
            this.ClientSize = new System.Drawing.Size(1024, 768);
            this.Name = "StepUp";
            this.Text = "StepUp";
            this.ResumeLayout(false);
        }
    }
}
