package com.upstagehandel

import android.content.Context
import android.content.Intent
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import android.print.PrintAttributes
import android.print.PrintManager
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.core.content.FileProvider
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream

class ReportPrintModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  private var activeWebView: WebView? = null

  override fun getName(): String = "ReportPrintModule"

  @ReactMethod
  fun printHtml(html: String, jobName: String, promise: Promise) {
    val activity = reactContext.currentActivity
    if (activity == null) {
      promise.reject("NO_ACTIVITY", "App activity is not ready for printing.")
      return
    }

    UiThreadUtil.runOnUiThread {
      try {
        val webView = WebView(activity)
        activeWebView = webView
        webView.settings.javaScriptEnabled = false
        webView.webViewClient = object : WebViewClient() {
          override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
            return true
          }

          override fun onPageFinished(view: WebView?, url: String?) {
            try {
              val printManager = activity.getSystemService(Context.PRINT_SERVICE) as? PrintManager
              if (printManager == null) {
                promise.reject("PRINT_UNAVAILABLE", "Android Print service is unavailable.")
                return
              }
              val safeName = if (jobName.isBlank()) "Upstage_CRM_Report" else jobName
              val adapter = webView.createPrintDocumentAdapter(safeName)
              val attrs = PrintAttributes.Builder()
                .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                .build()
              printManager.print(safeName, adapter, attrs)
              promise.resolve(true)
            } catch (e: Exception) {
              promise.reject("PRINT_ERROR", e.message ?: "Unable to start print job.", e)
            }
          }
        }
        webView.loadDataWithBaseURL(null, html, "text/HTML", "UTF-8", null)
      } catch (e: Exception) {
        promise.reject("WEBVIEW_ERROR", e.message ?: "Unable to render print preview.", e)
      }
    }
  }

  @ReactMethod
  fun shareReportPdf(payloadJson: String, fileName: String, mode: String, promise: Promise) {
    try {
      val payload = JSONObject(payloadJson)
      val safeFileName = fileName.replace(Regex("[^a-zA-Z0-9._-]"), "_").ifBlank { "upstage_report" }
      val reportsDir = File(reactContext.cacheDir, "reports")
      if (!reportsDir.exists()) reportsDir.mkdirs()
      val pdfFile = File(reportsDir, "$safeFileName.pdf")

      generateStructuredPdf(payload, pdfFile)

      val authority = "${reactContext.packageName}.fileprovider"
      val uri = FileProvider.getUriForFile(reactContext, authority, pdfFile)
      val summaryText = payload.optString("summaryText", "")
      val title = payload.optString("title", "Upstage CRM Report")

      val baseIntent = Intent(Intent.ACTION_SEND).apply {
        type = "application/pdf"
        putExtra(Intent.EXTRA_STREAM, uri)
        putExtra(Intent.EXTRA_SUBJECT, title)
        if (summaryText.isNotBlank()) {
          putExtra(Intent.EXTRA_TEXT, summaryText)
        }
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }

      val pm = reactContext.packageManager
      var deliveredVia = "chooser"

      if (mode == "whatsapp") {
        val candidates = listOf("com.whatsapp", "com.whatsapp.w4b")
        var waPkg: String? = null
        for (pkg in candidates) {
          val testIntent = Intent(baseIntent).setPackage(pkg)
          if (testIntent.resolveActivity(pm) != null) {
            waPkg = pkg
            break
          }
        }

        if (waPkg != null) {
          baseIntent.setPackage(waPkg)
          deliveredVia = waPkg
        }
      }

      val launchIntent = if (deliveredVia == "chooser") {
        val chooserTitle = if (mode == "whatsapp") {
          "Send Report PDF (WhatsApp not installed — choose app)"
        } else {
          "Share Report PDF"
        }
        Intent.createChooser(baseIntent, chooserTitle).apply {
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
      } else {
        baseIntent.apply {
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
      }

      val activity = reactContext.currentActivity
      if (activity != null) {
        activity.startActivity(launchIntent)
      } else {
        reactContext.startActivity(launchIntent)
      }

      val res = Arguments.createMap().apply {
        putBoolean("ok", true)
        putString("deliveredVia", deliveredVia)
        putString("filePath", pdfFile.absolutePath)
      }
      promise.resolve(res)
    } catch (e: Exception) {
      promise.reject("PDF_SHARE_ERROR", e.message ?: "Unable to export PDF report.", e)
    }
  }

  @ReactMethod
  fun shareCsvFile(csvContent: String, fileName: String, title: String, promise: Promise) {
    try {
      val safeFileName = fileName.replace(Regex("[^a-zA-Z0-9._-]"), "_").ifBlank { "upstage_report" }
      val reportsDir = File(reactContext.cacheDir, "reports")
      if (!reportsDir.exists()) reportsDir.mkdirs()
      val csvFile = File(reportsDir, "$safeFileName.csv")
      csvFile.writeText(csvContent, Charsets.UTF_8)

      val authority = "${reactContext.packageName}.fileprovider"
      val uri = FileProvider.getUriForFile(reactContext, authority, csvFile)

      val sendIntent = Intent(Intent.ACTION_SEND).apply {
        type = "text/csv"
        putExtra(Intent.EXTRA_STREAM, uri)
        putExtra(Intent.EXTRA_SUBJECT, title)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }

      val chooser = Intent.createChooser(sendIntent, "Export CSV Report").apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
      val activity = reactContext.currentActivity
      if (activity != null) {
        activity.startActivity(chooser)
      } else {
        reactContext.startActivity(chooser)
      }
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("CSV_SHARE_ERROR", e.message ?: "Unable to share CSV file.", e)
    }
  }

  private fun generateStructuredPdf(payload: JSONObject, outFile: File) {
    val pageWidth = 595
    val pageHeight = 842
    val margin = 32f
    val contentWidth = pageWidth - margin * 2

    val document = PdfDocument()
    var pageNum = 1
    var pageInfo = PdfDocument.PageInfo.Builder(pageWidth, pageHeight, pageNum).create()
    var page = document.startPage(pageInfo)
    var canvas = page.canvas
    var y = margin

    val titlePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = Color.WHITE
      textSize = 18f
      typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
    }
    val subWhitePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = Color.argb(225, 255, 255, 255)
      textSize = 10f
      typeface = Typeface.create(Typeface.DEFAULT, Typeface.NORMAL)
    }
    val badgePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = Color.WHITE
      textSize = 9.5f
      typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
    }
    val secHeadingPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = Color.parseColor("#111827")
      textSize = 12f
      typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
    }
    val labelPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = Color.parseColor("#6B7280")
      textSize = 9.5f
      typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
    }
    val valuePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = Color.parseColor("#111827")
      textSize = 15f
      typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
    }
    val subPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = Color.parseColor("#6B7280")
      textSize = 8.5f
    }
    val cellPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = Color.parseColor("#1F2937")
      textSize = 9.5f
    }
    val cellBoldPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = Color.parseColor("#111827")
      textSize = 9.5f
      typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
    }
    val borderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = Color.parseColor("#E5E7EB")
      strokeWidth = 1f
      style = Paint.Style.STROKE
    }
    val fillCardPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = Color.parseColor("#F7F7FB")
      style = Paint.Style.FILL
    }
    val fillHeaderRowPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = Color.parseColor("#EDE9FE")
      style = Paint.Style.FILL
    }
    val fillZebraPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = Color.parseColor("#FAFAFD")
      style = Paint.Style.FILL
    }
    val footerPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = Color.parseColor("#9CA3AF")
      textSize = 8.5f
    }

    fun drawFooter(c: Canvas, num: Int) {
      c.drawLine(margin, pageHeight - 36f, pageWidth - margin, pageHeight - 36f, borderPaint)
      c.drawText("Upstage CRM • Official Store Report", margin, pageHeight - 20f, footerPaint)
      val pLabel = "Page $num"
      val w = footerPaint.measureText(pLabel)
      c.drawText(pLabel, pageWidth - margin - w, pageHeight - 20f, footerPaint)
    }

    fun ensureSpace(neededHeight: Float) {
      if (y + neededHeight > pageHeight - 48f) {
        drawFooter(canvas, pageNum)
        document.finishPage(page)
        pageNum += 1
        pageInfo = PdfDocument.PageInfo.Builder(pageWidth, pageHeight, pageNum).create()
        page = document.startPage(pageInfo)
        canvas = page.canvas
        y = margin
      }
    }

    fun fitText(text: String, paint: Paint, maxWidth: Float): String {
      if (paint.measureText(text) <= maxWidth) return text
      var trimmed = text
      while (trimmed.isNotEmpty() && paint.measureText("$trimmed...") > maxWidth) {
        trimmed = trimmed.dropLast(1)
      }
      return if (trimmed.isEmpty()) text.take(1) else "$trimmed..."
    }

    // Header Banner
    val bannerHeight = 86f
    val bannerRect = RectF(margin, y, pageWidth - margin, y + bannerHeight)
    val bannerPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      shader = LinearGradient(
        margin, y, pageWidth - margin, y + bannerHeight,
        Color.parseColor("#7C5CFA"),
        Color.parseColor("#4324A8"),
        Shader.TileMode.CLAMP
      )
    }
    canvas.drawRoundRect(bannerRect, 14f, 14f, bannerPaint)

    val reportTitle = payload.optString("title", "EXECUTIVE REPORT")
    val shopName = payload.optString("shopName", "Upstage Store")
    val appName = payload.optString("appName", "All Connected Apps")
    val period = payload.optString("period", "Last 30 Days")
    val generatedAt = payload.optString("generatedAt", "")

    canvas.drawText(reportTitle, margin + 16f, y + 22f, badgePaint)
    canvas.drawText(fitText(shopName, titlePaint, contentWidth - 140f), margin + 16f, y + 46f, titlePaint)
    canvas.drawText(fitText("$appName • $generatedAt", subWhitePaint, contentWidth - 32f), margin + 16f, y + 66f, subWhitePaint)

    val pillW = badgePaint.measureText(period) + 20f
    val pillRect = RectF(pageWidth - margin - 16f - pillW, y + 12f, pageWidth - margin - 16f, y + 32f)
    val pillBgPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.argb(55, 255, 255, 255) }
    canvas.drawRoundRect(pillRect, 10f, 10f, pillBgPaint)
    canvas.drawText(period, pillRect.left + 10f, pillRect.top + 13.5f, badgePaint)

    y += bannerHeight + 18f

    // KPI Cards Grid
    val kpis = payload.optJSONArray("kpis") ?: JSONArray()
    if (kpis.length() > 0) {
      val cols = if (kpis.length() >= 4) 2 else kpis.length().coerceAtLeast(1)
      val gap = 10f
      val cardW = (contentWidth - gap * (cols - 1)) / cols
      val cardH = 56f

      var i = 0
      while (i < kpis.length()) {
        ensureSpace(cardH + 10f)
        for (c in 0 until cols) {
          val idx = i + c
          if (idx >= kpis.length()) break
          val obj = kpis.optJSONObject(idx) ?: continue
          val left = margin + c * (cardW + gap)
          val rect = RectF(left, y, left + cardW, y + cardH)
          canvas.drawRoundRect(rect, 10f, 10f, fillCardPaint)
          canvas.drawRoundRect(rect, 10f, 10f, borderPaint)

          canvas.drawText(fitText(obj.optString("label"), labelPaint, cardW - 20f), left + 10f, y + 17f, labelPaint)
          canvas.drawText(fitText(obj.optString("value"), valuePaint, cardW - 20f), left + 10f, y + 36f, valuePaint)
          canvas.drawText(fitText(obj.optString("sub"), subPaint, cardW - 20f), left + 10f, y + 49f, subPaint)
        }
        y += cardH + 10f
        i += cols
      }
      y += 6f
    }

    // Structured Sections / Tables
    val sections = payload.optJSONArray("sections") ?: JSONArray()
    for (sIdx in 0 until sections.length()) {
      val sec = sections.optJSONObject(sIdx) ?: continue
      val secTitle = sec.optString("title")
      val headers = sec.optJSONArray("headers") ?: JSONArray()
      val rows = sec.optJSONArray("rows") ?: JSONArray()

      ensureSpace(58f)
      canvas.drawText(secTitle, margin, y + 12f, secHeadingPaint)
      y += 20f

      val colCount = headers.length().coerceAtLeast(1)
      val firstColWeight = if (colCount > 1) 2.1f else 1f
      val totalWeight = firstColWeight + (colCount - 1)
      val colWidths = FloatArray(colCount) { idx ->
        if (idx == 0) contentWidth * (firstColWeight / totalWeight)
        else contentWidth * (1f / totalWeight)
      }

      // Draw Table Header
      val headerRowH = 24f
      canvas.drawRoundRect(RectF(margin, y, pageWidth - margin, y + headerRowH), 6f, 6f, fillHeaderRowPaint)
      var cx = margin + 8f
      for (hIdx in 0 until colCount) {
        val hText = headers.optString(hIdx)
        val w = colWidths[hIdx] - 12f
        val p = Paint(cellBoldPaint).apply { color = Color.parseColor("#4324A8") }
        val fitted = fitText(hText, p, w)
        if (hIdx == colCount - 1 && colCount > 1) {
          val tw = p.measureText(fitted)
          canvas.drawText(fitted, cx + colWidths[hIdx] - 16f - tw, y + 15.5f, p)
        } else {
          canvas.drawText(fitted, cx, y + 15.5f, p)
        }
        cx += colWidths[hIdx]
      }
      y += headerRowH

      if (rows.length() == 0) {
        ensureSpace(26f)
        canvas.drawText("No records for this selection.", margin + 8f, y + 16f, subPaint)
        y += 26f
      } else {
        for (rIdx in 0 until rows.length()) {
          val rowArr = rows.optJSONArray(rIdx) ?: continue
          val rowH = 22f
          ensureSpace(rowH + 4f)
          if (rIdx % 2 == 1) {
            canvas.drawRect(margin, y, pageWidth - margin, y + rowH, fillZebraPaint)
          }
          var rx = margin + 8f
          for (cIdx in 0 until colCount) {
            val valText = rowArr.optString(cIdx)
            val w = colWidths[cIdx] - 12f
            val p = if (cIdx == colCount - 1 && colCount > 1) cellBoldPaint else cellPaint
            val fitted = fitText(valText, p, w)
            if (cIdx == colCount - 1 && colCount > 1) {
              val tw = p.measureText(fitted)
              canvas.drawText(fitted, rx + colWidths[cIdx] - 16f - tw, y + 14.5f, p)
            } else {
              canvas.drawText(fitted, rx, y + 14.5f, p)
            }
            rx += colWidths[cIdx]
          }
          canvas.drawLine(margin, y + rowH, pageWidth - margin, y + rowH, borderPaint)
          y += rowH
        }
      }
      y += 14f
    }

    drawFooter(canvas, pageNum)
    document.finishPage(page)

    FileOutputStream(outFile).use { fos ->
      document.writeTo(fos)
    }
    document.close()
  }
}
