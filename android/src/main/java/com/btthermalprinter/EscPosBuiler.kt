package com.btthermalprinter

class EscPosBuilder {

    private val buffer = mutableListOf<Byte>()

    companion object {
        // Common ESC/POS commands
        val INIT            = byteArrayOf(0x1B, 0x40)          // Initialize printer
        val NEWLINE         = byteArrayOf(0x0A)                 // Line feed
        val ALIGN_LEFT      = byteArrayOf(0x1B, 0x61, 0x00)
        val ALIGN_CENTER    = byteArrayOf(0x1B, 0x61, 0x01)
        val ALIGN_RIGHT     = byteArrayOf(0x1B, 0x61, 0x02)
        val BOLD_ON         = byteArrayOf(0x1B, 0x45, 0x01)
        val BOLD_OFF        = byteArrayOf(0x1B, 0x45, 0x00)
        val DOUBLE_SIZE_ON  = byteArrayOf(0x1D, 0x21, 0x11)    // 2x width & height
        val DOUBLE_SIZE_OFF = byteArrayOf(0x1D, 0x21, 0x00)
        val CUT_PAPER       = byteArrayOf(0x1D, 0x56, 0x42, 0x00)
        val FEED_AND_CUT    = byteArrayOf(0x1D, 0x56, 0x41, 0x03)
        val SET_DEFAULT_LINE_SPACING = byteArrayOf(0x1B, 0x32)
    }

    fun init() = apply { buffer.addAll(INIT.toList()) }

    fun alignLeft() = apply { buffer.addAll(ALIGN_LEFT.toList()) }
    fun alignCenter() = apply { buffer.addAll(ALIGN_CENTER.toList()) }
    fun alignRight() = apply { buffer.addAll(ALIGN_RIGHT.toList()) }

    fun boldOn() = apply { buffer.addAll(BOLD_ON.toList()) }
    fun boldOff() = apply { buffer.addAll(BOLD_OFF.toList()) }

    fun doubleSizeOn() = apply { buffer.addAll(DOUBLE_SIZE_ON.toList()) }
    fun doubleSizeOff() = apply { buffer.addAll(DOUBLE_SIZE_OFF.toList()) }

    fun newline(count: Int = 1) = apply {
        repeat(count) { buffer.addAll(NEWLINE.toList()) }
    }

    fun setLineSpacing(height: Int) = apply {
        buffer.addAll(byteArrayOf(0x1B, 0x33, height.toByte()).toList())
    }

    fun setDefaultLineSpacing() = apply {
        buffer.addAll(SET_DEFAULT_LINE_SPACING.toList())
    }

    fun text(content: String, charset: String = "UTF-8") = apply {
        buffer.addAll(content.toByteArray(charset(charset)).toList())
    }

    fun line(content: String, charset: String = "UTF-8") = apply {
        text(content, charset)
        newline()
    }

    fun divider(char: Char = '-', width: Int = 32) = apply {
        line(char.toString().repeat(width))
    }

    // QR Code
    fun qrCode(data: String, size: Int = 6) = apply {
        val bytes = data.toByteArray(Charsets.UTF_8)
        val length = bytes.size + 3

        // Set QR model
        buffer.addAll(byteArrayOf(0x1D, 0x28, 0x6B, 0x04, 0x00, 0x31, 0x41, 0x32, 0x00).toList())
        // Set QR size
        buffer.addAll(byteArrayOf(0x1D, 0x28, 0x6B, 0x03, 0x00, 0x31, 0x43, size.toByte()).toList())
        // Set error correction level (M)
        buffer.addAll(byteArrayOf(0x1D, 0x28, 0x6B, 0x03, 0x00, 0x31, 0x45, 0x31).toList())
        // Store data
        buffer.addAll(byteArrayOf(
            0x1D, 0x28, 0x6B,
            (length and 0xFF).toByte(),
            (length shr 8 and 0xFF).toByte(),
            0x31, 0x50, 0x30
        ).toList())
        buffer.addAll(bytes.toList())
        // Print QR
        buffer.addAll(byteArrayOf(0x1D, 0x28, 0x6B, 0x03, 0x00, 0x31, 0x51, 0x30).toList())
    }

    fun cutPaper() = apply { buffer.addAll(FEED_AND_CUT.toList()) }

    fun build(): ByteArray = buffer.toByteArray()

    fun setTextSize(width: Int, height: Int) = apply {
        val size = ((width - 1) shl 4) or (height - 1)
        buffer.addAll(byteArrayOf(0x1D, 0x21, size.toByte()).toList())
    }

    fun underlineOn() = apply {
        buffer.addAll(byteArrayOf(0x1B, 0x2D, 0x01).toList())
    }

    fun underlineOff() = apply {
        buffer.addAll(byteArrayOf(0x1B, 0x2D, 0x00).toList())
    }
}