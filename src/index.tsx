import { NativeModules } from 'react-native';

const LINKING_ERROR = `The package 'react-native-bluetooth-thermal-printer' doesn't seem to be linked.`;

const BluetoothThermalPrinter = NativeModules.BluetoothThermalPrinter
  ? NativeModules.BluetoothThermalPrinter
  : new Proxy(
      {},
      {
        get() {
          throw new Error(LINKING_ERROR);
        },
      }
    );

// ── Types ────────────────────────────────────────────────

export interface PrinterDevice {
  name: string;
  address: string;
}

export type Align = 'left' | 'center' | 'right';
export type FontSize = 'normal' | 'large' | 'small';

export interface TextStyle {
  bold?: boolean;
  underline?: boolean;
  align?: Align;
  fontSize?: FontSize;
}

export interface RowColumn {
  text: string;
  width: number;
  align?: Align;
  style?: TextStyle;
}

type DocumentNode =
  | { type: 'text'; content: string; style?: TextStyle }
  | { type: 'divider'; char?: string; width?: number }
  | { type: 'newline'; count?: number }
  | { type: 'qr'; data: string; size?: number }
  | { type: 'row'; columns: RowColumn[] };

// ── Document Builder ─────────────────────────────────────

export class DocumentBuilder {
  private nodes: DocumentNode[] = [];
  private printerWidth: 32 | 48;

  constructor(printerWidth: 32 | 48 = 32) {
    this.printerWidth = printerWidth;
  }

  text(content: string, style?: TextStyle) {
    this.nodes.push({ type: 'text', content, style });
    return this;
  }

  line(content: string, style?: TextStyle) {
    this.nodes.push({ type: 'text', content: content + '\n', style });
    return this;
  }

  bold(content: string) {
    return this.line(content, { bold: true });
  }

  center(content: string, style?: TextStyle) {
    return this.line(content, { ...style, align: 'center' });
  }

  heading(content: string) {
    return this.line(content, {
      bold: true,
      align: 'center',
      fontSize: 'large',
    });
  }

  row(columns: RowColumn[]) {
    this.nodes.push({ type: 'row', columns });
    return this;
  }

  divider(char: string = '-') {
    this.nodes.push({ type: 'divider', char, width: this.printerWidth });
    return this;
  }

  newline(count: number = 1) {
    this.nodes.push({ type: 'newline', count });
    return this;
  }

  qrCode(data: string, size: number = 6) {
    this.nodes.push({ type: 'qr', data, size });
    return this;
  }

  toJSON(): string {
    return JSON.stringify({
      nodes: this.nodes,
      printerWidth: this.printerWidth,
    });
  }
}

// ── API ──────────────────────────────────────────────────

export function getPairedDevices(): Promise<PrinterDevice[]> {
  return BluetoothThermalPrinter.getPairedDevices();
}

export function connect(address: string): Promise<boolean> {
  return BluetoothThermalPrinter.connect(address);
}

export function disconnect(): Promise<boolean> {
  return BluetoothThermalPrinter.disconnect();
}

export function isConnected(): Promise<boolean> {
  return BluetoothThermalPrinter.isConnected();
}

export function printDocument(builder: DocumentBuilder): Promise<boolean> {
  return BluetoothThermalPrinter.printDocument(builder.toJSON());
}
