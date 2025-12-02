import React from 'react';
import { KeyConfig, ModifierState } from '../types';

interface KeypadProps {
  onKeyPress: (key: KeyConfig) => void;
  modifier: ModifierState;
}

const KEYS: KeyConfig[] = [
  // ROW 1: Function Keys (Apps, Symb, Plot, Num, Home)
  { label: 'Apps', value: 'APPS', type: 'action', color: 'gray', shiftLabel: 'Info', alphaLabel: 'Save' },
  { label: 'Symb', value: 'SYMB', type: 'action', color: 'gray', shiftLabel: 'Setup', alphaLabel: 'View' },
  { label: 'Plot', value: 'PLOT', type: 'action', color: 'gray', shiftLabel: 'Setup', alphaLabel: 'View' },
  { label: 'Num', value: 'NUM', type: 'action', color: 'gray', shiftLabel: 'Setup', alphaLabel: 'View' },
  { label: 'Home', value: 'HOME', type: 'action', color: 'black', shiftLabel: 'Modes', alphaLabel: '' },

  // ROW 2: Navigation & CAS
  { label: 'CAS', value: 'CAS', type: 'action', color: 'black', shiftLabel: 'Settings' },
  { label: 'View', value: 'VIEW', type: 'action', color: 'gray', shiftLabel: 'Copy' },
  { label: 'Esc', value: 'ESC', type: 'action', color: 'gray', shiftLabel: 'Clear' },
  { label: 'Menu', value: 'MENU', type: 'action', color: 'gray', shiftLabel: 'Paste' },
  { label: 'Bksp', value: 'BACKSPACE', type: 'action', color: 'gray', shiftLabel: 'Del' },

  // ROW 3: Variables & Shift/Alpha
  { label: 'Shift', value: 'SHIFT', type: 'action', color: 'orange' },
  { label: 'Alpha', value: 'ALPHA', type: 'action', color: 'blue' },
  { label: 'X,T,θ', value: 'x', type: 'number', color: 'black', shiftLabel: 'Apps' },
  { label: 'Vars', value: 'VARS', type: 'action', color: 'black', shiftLabel: 'Chars' },
  { label: 'Math', value: 'MATH', type: 'action', color: 'black', shiftLabel: 'Cmds' },

  // ROW 4: Advanced Math
  { label: 'x²', value: '^2', type: 'operator', color: 'black', shiftLabel: '√', alphaLabel: 'A' },
  { label: 'eˣ', value: 'exp(', type: 'function', color: 'black', shiftLabel: 'ln', alphaLabel: 'B' },
  { label: 'log', value: 'log(', type: 'function', color: 'black', shiftLabel: '10ˣ', alphaLabel: 'C' },
  { label: '8', value: '8', type: 'number', color: 'white', alphaLabel: 'H' }, // Swapped for layout
  { label: '9', value: '9', type: 'number', color: 'white', alphaLabel: 'I' }, // Swapped

  // Row 5
  { label: 'sin', value: 'sin(', type: 'function', color: 'black', shiftLabel: 'asin', alphaLabel: 'D' },
  { label: 'cos', value: 'cos(', type: 'function', color: 'black', shiftLabel: 'acos', alphaLabel: 'E' },
  { label: 'tan', value: 'tan(', type: 'function', color: 'black', shiftLabel: 'atan', alphaLabel: 'F' },
  { label: '7', value: '7', type: 'number', color: 'white', alphaLabel: 'G' }, 
  { label: '8', value: '8', type: 'number', color: 'white', alphaLabel: 'H' },

  // Row 6
  { label: 'Enter', value: 'ENTER', type: 'action', color: 'black', rowSpan: 2 },
  { label: '4', value: '4', type: 'number', color: 'white', alphaLabel: 'J' },
  { label: '5', value: '5', type: 'number', color: 'white', alphaLabel: 'K' },
  { label: '6', value: '6', type: 'number', color: 'white', alphaLabel: 'L' },
  { label: '×', value: '×', type: 'operator', color: 'white', alphaLabel: 'M' },

  // Row 7
  // Enter spans here
  { label: '1', value: '1', type: 'number', color: 'white', alphaLabel: 'N' },
  { label: '2', value: '2', type: 'number', color: 'white', alphaLabel: 'O' },
  { label: '3', value: '3', type: 'number', color: 'white', alphaLabel: 'P' },
  { label: '-', value: '-', type: 'operator', color: 'white', alphaLabel: 'Q' },

  // Row 8
  { label: 'On/Off', value: 'ON', type: 'action', color: 'black' },
  { label: '0', value: '0', type: 'number', color: 'white', alphaLabel: 'R' },
  { label: '.', value: '.', type: 'number', color: 'white', alphaLabel: 'S' },
  { label: 'Ans', value: 'ANS', type: 'number', color: 'white', alphaLabel: 'T' },
  { label: '+', value: '+', type: 'operator', color: 'white', alphaLabel: 'U' },
];

const Keypad: React.FC<KeypadProps> = ({ onKeyPress, modifier }) => {
  const getKeyColor = (color?: string, active?: boolean) => {
    if (active) return 'bg-yellow-100 text-black shadow-inner translate-y-[1px]';
    
    switch (color) {
      case 'orange': return 'bg-gradient-to-b from-orange-400 to-orange-500 text-white border-b-4 border-orange-700';
      case 'blue': return 'bg-gradient-to-b from-blue-400 to-blue-500 text-white border-b-4 border-blue-700';
      case 'black': return 'bg-gradient-to-b from-zinc-800 to-zinc-900 text-white border-b-4 border-zinc-950';
      case 'white': return 'bg-gradient-to-b from-zinc-200 to-zinc-300 text-zinc-900 border-b-4 border-zinc-400';
      case 'gray': return 'bg-gradient-to-b from-zinc-600 to-zinc-700 text-white border-b-4 border-zinc-900';
      default: return 'bg-zinc-700 text-white';
    }
  };

  const getLabel = (key: KeyConfig) => {
    if (modifier === ModifierState.SHIFT && key.shiftLabel) return key.shiftLabel;
    if (modifier === ModifierState.ALPHA && key.alphaLabel) return key.alphaLabel;
    return key.label;
  };

  const getSubLabel = (key: KeyConfig) => {
    if (modifier !== ModifierState.SHIFT && key.shiftLabel) return { text: key.shiftLabel, color: 'text-orange-400' };
    if (modifier !== ModifierState.ALPHA && key.alphaLabel) return { text: key.alphaLabel, color: 'text-blue-400' };
    return null;
  };

  return (
    <div className="grid grid-cols-5 gap-2 p-4 bg-zinc-800 rounded-b-xl select-none">
      {KEYS.map((key, idx) => {
        const isActive = (key.value === 'SHIFT' && modifier === ModifierState.SHIFT) || 
                         (key.value === 'ALPHA' && modifier === ModifierState.ALPHA);
        
        const sub = getSubLabel(key);

        return (
          <button
            key={idx}
            onClick={() => onKeyPress(key)}
            className={`
              relative rounded-md flex flex-col items-center justify-center p-1
              h-12 active:scale-95 active:border-b-0 active:translate-y-1 transition-all duration-75
              ${getKeyColor(key.color, isActive)}
              ${key.rowSpan ? `row-span-${key.rowSpan} h-full` : ''}
            `}
          >
            {/* Shift/Alpha Indicator above key */}
            {sub && (
              <span className={`absolute -top-3 right-1 text-[10px] font-bold ${sub.color}`}>
                {sub.text}
              </span>
            )}
            
            <span className={`font-semibold ${key.type === 'operator' || key.type === 'number' ? 'text-lg' : 'text-xs'}`}>
               {getLabel(key)}
            </span>
          </button>
        );
      })}
    </div>
  );
};

export default Keypad;
