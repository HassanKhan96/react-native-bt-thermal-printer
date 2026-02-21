package com.btthermalprinter

import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothSocket
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.OutputStream
import java.util.UUID

// SPP UUID - standard for classic Bluetooth serial communication
private val SPP_UUID: UUID = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB")

class BluetoothPrinterManager {

    private var bluetoothSocket: BluetoothSocket? = null
    private var outputStream: OutputStream? = null

    val isConnected: Boolean
        get() = bluetoothSocket?.isConnected == true

    // Get all already-paired devices
    @SuppressLint("MissingPermission")
    fun getPairedDevices(adapter: BluetoothAdapter): List<BluetoothDevice> {
        return adapter.bondedDevices.toList()
    }

    // Connect to a printer by MAC address
    @SuppressLint("MissingPermission")
    suspend fun connect(adapter: BluetoothAdapter, address: String): Result<Unit> =
        withContext(Dispatchers.IO) {
            runCatching {
                disconnect() // close any existing connection

                val device = adapter.getRemoteDevice(address)
                val socket = device.createRfcommSocketToServiceRecord(SPP_UUID)

                // Stop discovery before connecting (important!)
                adapter.cancelDiscovery()

                socket.connect()

                bluetoothSocket = socket
                outputStream = socket.outputStream
            }
        }

    // Disconnect
    fun disconnect() {
        runCatching {
            outputStream?.close()
            bluetoothSocket?.close()
        }
        outputStream = null
        bluetoothSocket = null
    }

    // Low level: send raw bytes
    suspend fun sendBytes(data: ByteArray): Result<Unit?> =
        withContext(Dispatchers.IO) {
            runCatching {
                outputStream?.write(data)
                outputStream?.flush()
            }
        }
}