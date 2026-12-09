import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

function googleVerificationPlugin(verificationToken) {
  return {
    name: 'google-site-verification',
    transformIndexHtml(html) {
      if (!verificationToken) return html
      const escapedToken = verificationToken.replace(/[&<>"']/g, (character) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[character])
      return html.replace('</head>', `    <meta name="google-site-verification" content="${escapedToken}" />\n  </head>`)
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), googleVerificationPlugin(env.VITE_GOOGLE_SITE_VERIFICATION?.trim())],
  }
})
