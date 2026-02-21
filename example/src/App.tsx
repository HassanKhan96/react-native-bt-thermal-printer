import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  PermissionsAndroid,
  Platform,
} from 'react-native';

// ── Replace with your actual library import ──────────────────────
import {
  getPairedDevices,
  connect,
  disconnect,
  printDocument,
  DocumentBuilder,
} from '../../src/index';

type Device = { name: string; address: string };
type LogEntry = {
  id: number;
  message: string;
  type: 'info' | 'success' | 'error';
};

let logId = 0;

const requestBluetoothPermissions = async () => {
  if (Platform.OS !== 'android') return true;

  // Android 12+ (API 31+) requires runtime permission
  if (Platform.Version >= 31) {
    const results = await PermissionsAndroid.requestMultiple([
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
    ]);

    return (
      results['android.permission.BLUETOOTH_CONNECT'] ===
        PermissionsAndroid.RESULTS.GRANTED &&
      results['android.permission.BLUETOOTH_SCAN'] ===
        PermissionsAndroid.RESULTS.GRANTED
    );
  }

  // Android 11 and below only needs COARSE location for scanning
  const result = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION
  );
  return result === PermissionsAndroid.RESULTS.GRANTED;
};

export default function App() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [selectedDevice, setSelectedDevice] = useState<Device | null>(null);
  const [connected, setConnected] = useState(false);
  const [loadingDevices, setLoadingDevices] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [logs, setLogs] = useState<LogEntry[]>([]);

  const statusPulse = useRef(new Animated.Value(1)).current;
  const printScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    requestBluetoothPermissions().then((granted) => {
      if (granted) {
        addLog('Bluetooth permissions granted', 'success');
      } else {
        addLog('Bluetooth permissions denied', 'error');
      }
    });
  }, []);

  useEffect(() => {
    if (connected) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(statusPulse, {
            toValue: 1.4,
            duration: 900,
            useNativeDriver: true,
          }),
          Animated.timing(statusPulse, {
            toValue: 1,
            duration: 900,
            useNativeDriver: true,
          }),
        ])
      ).start();
    } else {
      statusPulse.stopAnimation();
      statusPulse.setValue(1);
    }
  }, [connected, statusPulse]);

  const addLog = (message: string, type: LogEntry['type'] = 'info') => {
    setLogs((prev) => [{ id: logId++, message, type }, ...prev.slice(0, 19)]);
  };

  const handleScanDevices = async () => {
    const granted = await requestBluetoothPermissions();
    if (!granted) {
      addLog(
        'Bluetooth permission denied — go to app settings to enable',
        'error'
      );
      return;
    }
    setLoadingDevices(true);

    addLog('Scanning for paired devices...');
    try {
      const result = await getPairedDevices();
      setDevices(result);
      addLog(`Found ${result.length} paired device(s)`, 'success');
      if (result.length > 0 && !selectedDevice)
        setSelectedDevice(result?.[0] || null);
    } catch (e: any) {
      addLog(`Scan failed: ${e.message}`, 'error');
    } finally {
      setLoadingDevices(false);
    }
  };

  const handleConnect = async () => {
    if (!selectedDevice) return;
    setConnecting(true);
    addLog(`Connecting to ${selectedDevice.name}...`);
    try {
      await connect(selectedDevice.address);
      setConnected(true);
      addLog(`Connected to ${selectedDevice.name}`, 'success');
    } catch (e: any) {
      addLog(`Connection failed: ${e.message}`, 'error');
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    try {
      await disconnect();
      setConnected(false);
      addLog('Disconnected from printer', 'info');
    } catch (e: any) {
      addLog(`Disconnect failed: ${e.message}`, 'error');
    }
  };

  const handlePrint = async () => {
    if (!connected) {
      addLog('Not connected to any printer', 'error');
      return;
    }

    Animated.sequence([
      Animated.timing(printScale, {
        toValue: 0.95,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.timing(printScale, {
        toValue: 1,
        duration: 100,
        useNativeDriver: true,
      }),
    ]).start();

    setPrinting(true);
    addLog('Sending document to printer...');
    try {
      const doc = new DocumentBuilder(32)
        .heading('MY STORE')
        .center('123 Main Street')
        .center('Tel: 0300-1234567')
        .divider()
        .row([
          { text: 'Item', width: 16, align: 'left' },
          { text: 'Qty', width: 6, align: 'center' },
          { text: 'Price', width: 10, align: 'right' },
        ])
        .divider()
        .row([
          { text: 'Chicken Burger', width: 16, align: 'left' },
          { text: '2', width: 6, align: 'center' },
          { text: '$10.00', width: 10, align: 'right' },
        ])
        .row([
          { text: 'French Fries', width: 16, align: 'left' },
          { text: '1', width: 6, align: 'center' },
          { text: '$3.00', width: 10, align: 'right' },
        ])
        .row([
          { text: 'Soft Drink', width: 16, align: 'left' },
          { text: '2', width: 6, align: 'center' },
          { text: '$4.00', width: 10, align: 'right' },
        ])
        .divider()
        .row([
          { text: 'TOTAL', width: 22, align: 'left', style: { bold: true } },
          { text: '$17.00', width: 10, align: 'right', style: { bold: true } },
        ])
        .newline()
        .qrCode('https://mystore.com/receipt/001')
        .newline(3);

      await printDocument(doc);
      addLog('Document printed successfully!', 'success');
    } catch (e: any) {
      addLog(`Print failed: ${e.message}`, 'error');
    } finally {
      setPrinting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor="#0a0a0a" />

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerEyebrow}>THERMAL PRINTER</Text>
        <Text style={styles.headerTitle}>Control Panel</Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Status Card */}
        <View style={styles.statusCard}>
          <View style={styles.statusLeft}>
            <View style={styles.statusDotWrapper}>
              <Animated.View
                style={[
                  styles.statusDotRing,
                  {
                    backgroundColor: connected ? '#22c55e22' : '#ef444422',
                    transform: [{ scale: statusPulse }],
                  },
                ]}
              />
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: connected ? '#22c55e' : '#ef4444' },
                ]}
              />
            </View>
            <View>
              <Text style={styles.statusLabel}>STATUS</Text>
              <Text
                style={[
                  styles.statusValue,
                  { color: connected ? '#22c55e' : '#ef4444' },
                ]}
              >
                {connected ? 'CONNECTED' : 'DISCONNECTED'}
              </Text>
            </View>
          </View>
          {connected && selectedDevice && (
            <View style={styles.statusRight}>
              <Text style={styles.statusDeviceName} numberOfLines={1}>
                {selectedDevice.name}
              </Text>
              <Text style={styles.statusDeviceAddr}>
                {selectedDevice.address}
              </Text>
            </View>
          )}
        </View>

        {/* 01 Scan */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>01 — DEVICES</Text>

          <TouchableOpacity
            style={[styles.scanButton, loadingDevices && styles.buttonDisabled]}
            onPress={handleScanDevices}
            disabled={loadingDevices}
            activeOpacity={0.8}
          >
            {loadingDevices ? (
              <ActivityIndicator color="#0a0a0a" size="small" />
            ) : (
              <Text style={styles.scanButtonText}>⟳ SCAN PAIRED DEVICES</Text>
            )}
          </TouchableOpacity>

          {/* Dropdown */}
          {devices.length > 0 && (
            <View style={styles.dropdownWrapper}>
              <TouchableOpacity
                style={styles.dropdownTrigger}
                onPress={() => setDropdownOpen((o) => !o)}
                activeOpacity={0.8}
              >
                <View>
                  <Text style={styles.dropdownLabel}>SELECT PRINTER</Text>
                  <Text style={styles.dropdownValue} numberOfLines={1}>
                    {selectedDevice?.name ?? 'Choose a device'}
                  </Text>
                </View>
                <Text style={styles.chevron}>{dropdownOpen ? '▴' : '▾'}</Text>
              </TouchableOpacity>

              {dropdownOpen && (
                <View style={styles.dropdownList}>
                  {devices.map((device, index) => (
                    <TouchableOpacity
                      key={device.address}
                      style={[
                        styles.dropdownItem,
                        index < devices.length - 1 && styles.dropdownItemBorder,
                        selectedDevice?.address === device.address &&
                          styles.dropdownItemActive,
                      ]}
                      onPress={() => {
                        setSelectedDevice(device);
                        setDropdownOpen(false);
                      }}
                      activeOpacity={0.7}
                    >
                      <View style={styles.deviceIcon}>
                        <Text style={{ fontSize: 18 }}>🖨</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.deviceName}>{device.name}</Text>
                        <Text style={styles.deviceAddr}>{device.address}</Text>
                      </View>
                      {selectedDevice?.address === device.address && (
                        <Text style={styles.checkmark}>✓</Text>
                      )}
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>
          )}
        </View>

        {/* 02 Connect */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>02 — CONNECTION</Text>
          <TouchableOpacity
            style={[
              styles.connectButton,
              connected && styles.connectButtonActive,
              (!selectedDevice || connecting) && styles.buttonDisabled,
            ]}
            onPress={connected ? handleDisconnect : handleConnect}
            disabled={!selectedDevice || connecting}
            activeOpacity={0.85}
          >
            {connecting ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text style={styles.connectButtonText}>
                {connected ? '✕  DISCONNECT' : '⚡  CONNECT TO PRINTER'}
              </Text>
            )}
          </TouchableOpacity>
        </View>

        {/* 03 Print */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>03 — PRINT TEST</Text>

          {/* Receipt Preview */}
          <View style={styles.receiptCard}>
            <Text style={styles.receiptBadge}>RECEIPT PREVIEW</Text>
            <View style={styles.receipt}>
              <Text style={styles.rStoreName}>MY STORE</Text>
              <Text style={styles.rAddress}>123 Main Street</Text>
              <Text style={styles.rAddress}>Tel: 0300-1234567</Text>
              <Text style={styles.rDivider}>
                {'- - - - - - - - - - - - - -'}
              </Text>
              <View style={styles.rRow}>
                <Text style={[styles.rItem, styles.rColHeader]}>Item</Text>
                <Text style={[styles.rQty, styles.rColHeader]}>Qty</Text>
                <Text style={[styles.rPrice, styles.rColHeader]}>Price</Text>
              </View>
              <Text style={styles.rDivider}>
                {'- - - - - - - - - - - - - -'}
              </Text>
              {[
                ['Chicken Burger', '2', '$10.00'],
                ['French Fries', '1', '$3.00'],
                ['Soft Drink', '2', '$4.00'],
              ].map(([item, qty, price]) => (
                <View key={item} style={styles.rRow}>
                  <Text style={styles.rItem}>{item}</Text>
                  <Text style={styles.rQty}>{qty}</Text>
                  <Text style={styles.rPrice}>{price}</Text>
                </View>
              ))}
              <Text style={styles.rDivider}>
                {'- - - - - - - - - - - - - -'}
              </Text>
              <View style={styles.rRow}>
                <Text style={[styles.rItem, styles.rTotalLabel]}>TOTAL</Text>
                <Text style={[styles.rPrice, styles.rTotalValue]}>$17.00</Text>
              </View>
              <View style={styles.rQr}>
                <Text style={styles.rQrText}>
                  ▪▪▪▫▪{'\n'}▪▫▪▫▪{'\n'}▪▪▪▫▫
                </Text>
              </View>
            </View>
          </View>

          <Animated.View style={{ transform: [{ scale: printScale }] }}>
            <TouchableOpacity
              style={[
                styles.printButton,
                (!connected || printing) && styles.buttonDisabled,
              ]}
              onPress={handlePrint}
              disabled={!connected || printing}
              activeOpacity={0.85}
            >
              {printing ? (
                <ActivityIndicator color="#0a0a0a" size="small" />
              ) : (
                <Text style={styles.printButtonText}>⬡ PRINT RECEIPT</Text>
              )}
            </TouchableOpacity>
          </Animated.View>
        </View>

        {/* 04 Log */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>04 — LOG</Text>
          <View style={styles.logBox}>
            {logs.length === 0 ? (
              <Text style={styles.logEmpty}>No activity yet...</Text>
            ) : (
              logs.map((log) => (
                <View key={log.id} style={styles.logRow}>
                  <Text
                    style={[
                      styles.logBullet,
                      log.type === 'success' && { color: '#22c55e' },
                      log.type === 'error' && { color: '#ef4444' },
                    ]}
                  >
                    ●
                  </Text>
                  <Text
                    style={[
                      styles.logText,
                      log.type === 'success' && { color: '#4ade80' },
                      log.type === 'error' && { color: '#f87171' },
                    ]}
                  >
                    {log.message}
                  </Text>
                </View>
              ))
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0a0a0a' },

  header: {
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 18,
    borderBottomWidth: 1,
    borderBottomColor: '#1c1c1c',
  },
  headerEyebrow: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 4,
    color: '#f97316',
    marginBottom: 4,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#f1f5f9',
    letterSpacing: -0.5,
  },

  scroll: { flex: 1 },
  scrollContent: { padding: 20, paddingBottom: 48, gap: 28 },

  // Status
  statusCard: {
    backgroundColor: '#111',
    borderRadius: 16,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#1e1e1e',
  },
  statusLeft: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  statusDotWrapper: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusDotRing: {
    position: 'absolute',
    width: 20,
    height: 20,
    borderRadius: 10,
  },
  statusDot: { width: 10, height: 10, borderRadius: 5 },
  statusLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 2,
    color: '#475569',
  },
  statusValue: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1,
    marginTop: 2,
  },
  statusRight: { alignItems: 'flex-end', maxWidth: 140 },
  statusDeviceName: { fontSize: 12, fontWeight: '700', color: '#cbd5e1' },
  statusDeviceAddr: { fontSize: 10, color: '#475569', marginTop: 2 },

  // Section
  section: { gap: 12 },
  sectionTitle: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 3,
    color: '#f97316',
  },

  // Scan
  scanButton: {
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
  },
  scanButtonText: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 2,
    color: '#0a0a0a',
  },

  // Dropdown
  dropdownWrapper: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1e1e1e',
    overflow: 'hidden',
  },
  dropdownTrigger: {
    backgroundColor: '#111',
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dropdownLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 2,
    color: '#475569',
  },
  dropdownValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#f1f5f9',
    marginTop: 3,
  },
  chevron: { fontSize: 16, color: '#475569' },
  dropdownList: { borderTopWidth: 1, borderTopColor: '#1e1e1e' },
  dropdownItem: {
    backgroundColor: '#0d0d0d',
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dropdownItemBorder: { borderBottomWidth: 1, borderBottomColor: '#161616' },
  dropdownItemActive: { backgroundColor: '#161616' },
  deviceIcon: {
    width: 38,
    height: 38,
    borderRadius: 8,
    backgroundColor: '#1a1a1a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deviceName: { fontSize: 13, fontWeight: '600', color: '#f1f5f9' },
  deviceAddr: { fontSize: 10, color: '#475569', marginTop: 2 },
  checkmark: { fontSize: 16, color: '#f97316', fontWeight: '800' },

  // Connect
  connectButton: {
    backgroundColor: '#f97316',
    borderRadius: 12,
    paddingVertical: 17,
    alignItems: 'center',
  },
  connectButtonActive: { backgroundColor: '#1e293b' },
  connectButtonText: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 2,
    color: '#fff',
  },

  // Receipt
  receiptCard: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1e1e1e',
    overflow: 'hidden',
  },
  receiptBadge: {
    backgroundColor: '#111',
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 2,
    color: '#475569',
  },
  receipt: {
    backgroundColor: '#fafaf9',
    padding: 16,
    gap: 5,
  },
  rStoreName: {
    fontFamily: 'monospace',
    fontSize: 15,
    fontWeight: '800',
    color: '#111',
    textAlign: 'center',
    letterSpacing: 2,
    marginBottom: 2,
  },
  rAddress: {
    fontFamily: 'monospace',
    fontSize: 11,
    color: '#555',
    textAlign: 'center',
  },
  rDivider: {
    fontFamily: 'monospace',
    fontSize: 11,
    color: '#bbb',
    textAlign: 'center',
    marginVertical: 2,
  },
  rRow: { flexDirection: 'row' },
  rItem: { fontFamily: 'monospace', fontSize: 11, color: '#333', flex: 1 },
  rQty: {
    fontFamily: 'monospace',
    fontSize: 11,
    color: '#333',
    width: 32,
    textAlign: 'center',
  },
  rPrice: {
    fontFamily: 'monospace',
    fontSize: 11,
    color: '#333',
    width: 56,
    textAlign: 'right',
  },
  rColHeader: { color: '#888', fontSize: 10 },
  rTotalLabel: { fontWeight: '800', color: '#111', fontSize: 12 },
  rTotalValue: { fontWeight: '800', color: '#111', fontSize: 12 },
  rQr: { alignItems: 'center', marginTop: 10 },
  rQrText: {
    fontFamily: 'monospace',
    fontSize: 16,
    color: '#111',
    textAlign: 'center',
    lineHeight: 18,
  },

  // Print Button
  printButton: {
    backgroundColor: '#f97316',
    borderRadius: 12,
    paddingVertical: 18,
    alignItems: 'center',
  },
  printButtonText: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 2,
    color: '#0a0a0a',
  },

  // Log
  logBox: {
    backgroundColor: '#080808',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1a1a1a',
    minHeight: 90,
    gap: 8,
  },
  logEmpty: { fontSize: 12, color: '#334155', fontFamily: 'monospace' },
  logRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  logBullet: { fontSize: 8, color: '#475569', marginTop: 3 },
  logText: { fontSize: 11, color: '#64748b', fontFamily: 'monospace', flex: 1 },

  buttonDisabled: { opacity: 0.35 },
});
