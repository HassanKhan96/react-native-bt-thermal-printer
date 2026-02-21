package com.btthermalprinter

import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothManager
import android.content.Context
import com.facebook.react.bridge.*
import com.facebook.react.module.annotations.ReactModule
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

@ReactModule(name = BluetoothThermalPrinterModule.NAME)
class BluetoothThermalPrinterModule(
    private val reactContext: ReactApplicationContext
) : ReactContextBaseJavaModule(reactContext) {

    companion object {
        const val NAME = "BluetoothThermalPrinter"
    }

    override fun getName() = NAME

    private val printerManager = BluetoothPrinterManager()
    private val scope = CoroutineScope(Dispatchers.IO + SupervisorJob())

    private fun getBluetoothAdapter(): BluetoothAdapter? {
        val manager = reactContext.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager
        return manager?.adapter
    }

    @SuppressLint("MissingPermission")
    @ReactMethod
    fun getPairedDevices(promise: Promise) {
        try {
            val adapter = getBluetoothAdapter()
                ?: return promise.reject("BT_ERROR", "Bluetooth not available")

            val devicesArray = WritableNativeArray()
            printerManager.getPairedDevices(adapter).forEach { device ->
                val map = WritableNativeMap()
                map.putString("name", device.name ?: "Unknown")
                map.putString("address", device.address)
                devicesArray.pushMap(map)
            }
            promise.resolve(devicesArray)
        } catch (e: Exception) {
            promise.reject("BT_ERROR", e.message)
        }
    }

    @ReactMethod
    fun connect(address: String, promise: Promise) {
        val adapter = getBluetoothAdapter()
            ?: return promise.reject("BT_ERROR", "Bluetooth not available")

        scope.launch {
            printerManager.connect(adapter, address)
                .onSuccess { promise.resolve(true) }
                .onFailure { promise.reject("CONNECT_ERROR", it.message) }
        }
    }

    @ReactMethod
    fun disconnect(promise: Promise) {
        printerManager.disconnect()
        promise.resolve(true)
    }

    @ReactMethod
    fun isConnected(promise: Promise) {
        promise.resolve(printerManager.isConnected)
    }

    @ReactMethod
    fun printDocument(jsonDocument: String, promise: Promise) {
        if (!printerManager.isConnected) {
            return promise.reject("NOT_CONNECTED", "Printer is not connected")
        }

        scope.launch {
            try {
                val doc = org.json.JSONObject(jsonDocument)
                val printerWidth = doc.optInt("printerWidth", 32)
                val renderer = JsonToEscPosRenderer(printerWidth)
                val bytes = renderer.render(jsonDocument)

                printerManager.sendBytes(bytes)
                    .onSuccess { promise.resolve(true) }
                    .onFailure { promise.reject("PRINT_ERROR", it.message) }
            } catch (e: Exception) {
                promise.reject("RENDER_ERROR", e.message)
            }
        }
    }
}
