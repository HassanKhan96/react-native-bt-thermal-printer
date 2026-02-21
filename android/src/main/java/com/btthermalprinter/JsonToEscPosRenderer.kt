package com.btthermalprinter

import org.json.JSONArray
import org.json.JSONObject

class JsonToEscPosRenderer(private val printerWidth: Int = 32) {

    val colSpacing = 2
    fun render(jsonString: String): ByteArray {
        val doc = JSONObject(jsonString)
        val nodes = doc.getJSONArray("nodes")
        val builder = EscPosBuilder().init()

        for (i in 0 until nodes.length()) {
            val node = nodes.getJSONObject(i)
            when (node.getString("type")) {
                "text"    -> renderText(builder, node)
                "divider" -> renderDivider(builder, node)
                "newline" -> renderNewline(builder, node)
                "row"     -> renderRow(builder, node)
                "qr"      -> renderQr(builder, node)
                "space"   -> renderSpace(builder, node)
            }
        }

        return builder.build()
    }

    private fun renderSpace(builder: EscPosBuilder, node: JSONObject) {
        val height = node.optInt("height", 0)
        if (height > 0) {
            builder.setLineSpacing(height)
            builder.newline(1)
            builder.setDefaultLineSpacing()
        }
    }

    private fun applyStyle(builder: EscPosBuilder, style: JSONObject?) {
        if (style == null) return

        when (style.optString("align", "left")) {
            "center" -> builder.alignCenter()
            "right"  -> builder.alignRight()
            else     -> builder.alignLeft()
        }

        if (style.optBoolean("bold")) builder.boldOn()
        if (style.optBoolean("underline")) builder.underlineOn()

        when (style.optString("fontSize", "normal")) {
            "large" -> builder.setTextSize(2, 2)
            "small" -> builder.setTextSize(1, 1)
            else    -> builder.setTextSize(1, 1)
        }
    }

    private fun resetStyle(builder: EscPosBuilder) {
        builder.boldOff()
        builder.underlineOff()
        builder.setTextSize(1, 1)
        builder.alignLeft()
    }

    private fun renderText(builder: EscPosBuilder, node: JSONObject) {
        val style = node.optJSONObject("style")
        applyStyle(builder, style)
        builder.text(node.getString("content"))
        resetStyle(builder)
    }

    private fun renderDivider(builder: EscPosBuilder, node: JSONObject) {
        val char  = node.optString("char", "-")
        val width = node.optInt("width", printerWidth)
        builder.alignLeft()
        builder.line(char.repeat(width))
    }

    private fun renderNewline(builder: EscPosBuilder, node: JSONObject) {
        val count = node.optInt("count", 1)
        builder.newline(count)
    }

    private fun renderRow(builder: EscPosBuilder, node: JSONObject) {
        val columns = node.getJSONArray("columns")
        builder.alignLeft()
        val lines = buildRowLines(columns)
        lines.forEach { builder.line(it) }
    }

    private fun buildRowLines(columns: JSONArray): List<String> {
        // Step 1: wrap each column's text into lines that fit its width
        val columnLines = mutableListOf<List<String>>()

        for (i in 0 until columns.length()) {
            val col   = columns.getJSONObject(i)
            val text  = col.getString("text")
            val width = col.getInt("width")
            columnLines.add(wrapText(text, width))
        }

        // Step 2: find how many lines the tallest column needs
        val maxLines = columnLines.maxOf { it.size }

        // Step 3: build each line by combining all columns side by side
        val result = mutableListOf<String>()
        for (lineIndex in 0 until maxLines) {
            val sb = StringBuilder()
            for (colIndex in 0 until columns.length()) {
                val col      = columns.getJSONObject(colIndex)
                val width    = col.getInt("width")
                val align    = col.optString("align", "left")
                val colLines = columnLines[colIndex]

                // If this column has no more lines, fill with spaces
                val text = if (lineIndex < colLines.size) colLines[lineIndex] else ""
                sb.append(padText(text, width, align))
            }
            result.add(sb.toString())
        }

        return result
    }

    private fun wrapText(text: String, width: Int): List<String> {
        if (text.length <= width-colSpacing) return listOf(text)

        val lines = mutableListOf<String>()
        val words = text.split(" ")
        var currentLine = StringBuilder()

        for (word in words) {
            // If a single word is longer than width, hard break it
            if (word.length > width-colSpacing) {
                if (currentLine.isNotEmpty()) {
                    lines.add(currentLine.toString())
                    currentLine = StringBuilder()
                }
                var remaining = word
                while (remaining.length > width) {
                    lines.add(remaining.substring(0, width))
                    remaining = remaining.substring(width)
                }
                currentLine.append(remaining)
                continue
            }

            val wouldBe = if (currentLine.isEmpty()) word else "$currentLine $word"
            if (wouldBe.length <= width) {
                currentLine = StringBuilder(wouldBe)
            } else {
                lines.add(currentLine.toString())
                currentLine = StringBuilder(word)
            }
        }

        if (currentLine.isNotEmpty()) lines.add(currentLine.toString())
        return lines
    }

    private fun buildRowText(columns: JSONArray): String {
        val sb = StringBuilder()
        for (i in 0 until columns.length()) {
            val col   = columns.getJSONObject(i)
            val text  = col.getString("text")
            val width = col.getInt("width")
            val align = col.optString("align", "left")
            sb.append(padText(text, width, align))
        }
        return sb.toString()
    }

    private fun padText(text: String, width: Int, align: String): String {
        val truncated = if (text.length > width) text.substring(0, width) else text
        return when (align) {
            "right"  -> truncated.padStart(width)
            "center" -> {
                val totalPad = width - truncated.length
                val leftPad  = totalPad / 2
                val rightPad = totalPad - leftPad
                " ".repeat(leftPad) + truncated + " ".repeat(rightPad)
            }
            else -> truncated.padEnd(width)
        }
    }

    private fun renderQr(builder: EscPosBuilder, node: JSONObject) {
        val data = node.getString("data")
        val size = node.optInt("size", 6)
        builder.alignCenter()
        builder.qrCode(data, size)
        builder.alignLeft()
    }
}
