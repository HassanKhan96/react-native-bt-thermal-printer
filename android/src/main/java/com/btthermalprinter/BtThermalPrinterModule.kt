package com.btthermalprinter

import com.facebook.react.bridge.ReactApplicationContext

class BtThermalPrinterModule(reactContext: ReactApplicationContext) :
  NativeBtThermalPrinterSpec(reactContext) {

  override fun multiply(a: Double, b: Double): Double {
    return a * b
  }

  companion object {
    const val NAME = NativeBtThermalPrinterSpec.NAME
  }
}
