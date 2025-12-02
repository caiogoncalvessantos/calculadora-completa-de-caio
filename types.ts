
export enum AppMode {
  HOME = 'HOME',
  CAS = 'CAS',
  GRAPH_2D = 'GRAPH_2D',
  GRAPH_3D = 'GRAPH_3D',
  APPS_MENU = 'APPS_MENU',
  APP_STRUCTURES = 'APP_STRUCTURES',
  APP_AERO = 'APP_AERO',
  APP_THERMO = 'APP_THERMO',
  APP_PERF = 'APP_PERF',
  APP_WNB = 'APP_WNB',
  APP_RH = 'APP_RH',
  APP_ACCOUNTING = 'APP_ACCOUNTING'
}

export enum ModifierState {
  NONE = 'NONE',
  SHIFT = 'SHIFT',
  ALPHA = 'ALPHA'
}

export interface HistoryItem {
  id: string;
  expression: string;
  result: string;
  type: 'calc' | 'cas' | 'error';
}

export interface KeyConfig {
  label: string;
  value: string;
  type: 'action' | 'number' | 'operator' | 'function';
  shiftLabel?: string;
  shiftValue?: string;
  alphaLabel?: string;
  alphaValue?: string;
  color?: 'gray' | 'black' | 'orange' | 'blue' | 'white';
  rowSpan?: number;
  colSpan?: number;
}
