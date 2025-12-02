
import React, { useState } from 'react';
import Screen from './components/Screen';
import Keypad from './components/Keypad';
import { AppMode, HistoryItem, KeyConfig, ModifierState } from './types';
import { evaluateLocal, evaluateCAS } from './services/mathService';

const App: React.FC = () => {
  const [input, setInput] = useState<string>('');
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [mode, setMode] = useState<AppMode>(AppMode.HOME);
  const [modifier, setModifier] = useState<ModifierState>(ModifierState.NONE);
  const [loading, setLoading] = useState(false);

  const handleKeyPress = async (key: KeyConfig) => {
    // 1. Handle Modifiers
    if (key.value === 'SHIFT') {
      setModifier(modifier === ModifierState.SHIFT ? ModifierState.NONE : ModifierState.SHIFT);
      return;
    }
    if (key.value === 'ALPHA') {
      setModifier(modifier === ModifierState.ALPHA ? ModifierState.NONE : ModifierState.ALPHA);
      return;
    }

    // 2. Handle System Keys
    if (key.value === 'HOME') {
      setMode(AppMode.HOME);
      setModifier(ModifierState.NONE);
      return;
    }
    if (key.value === 'CAS') {
      setMode(AppMode.CAS);
      setModifier(ModifierState.NONE);
      return;
    }
    if (key.value === 'APPS') {
      setMode(mode === AppMode.APPS_MENU ? AppMode.HOME : AppMode.APPS_MENU);
      return;
    }
    if (key.value === 'PLOT') {
      // Toggle between 2D and 3D if in plot mode, otherwise go to 2D
      if (mode === AppMode.GRAPH_2D) setMode(AppMode.GRAPH_3D);
      else if (mode === AppMode.GRAPH_3D) setMode(AppMode.GRAPH_2D);
      else setMode(AppMode.GRAPH_2D);
      return;
    }
    if (key.value === 'BACKSPACE') {
      setInput((prev) => prev.slice(0, -1));
      return;
    }
    if (key.value === 'ESC') {
      setInput('');
      return;
    }

    // 3. Handle Special Actions inside Apps Menu
    if (mode === AppMode.APPS_MENU) {
       return; 
    }

    // 4. Handle Execution
    if (key.value === 'ENTER') {
      if (!input.trim()) return;

      // If in Graph mode, ENTER just updates the graph (by updating input state, which triggers effect)
      if (mode === AppMode.GRAPH_2D || mode === AppMode.GRAPH_3D) {
        return;
      }

      setLoading(true);
      try {
        let result = '';
        const currentExpression = input;
        
        // Mode decision logic
        if (mode === AppMode.CAS) {
          result = await evaluateCAS(currentExpression);
        } else {
          // Standard Calc Mode
          result = evaluateLocal(currentExpression);
        }

        const newItem: HistoryItem = {
          id: Date.now().toString(),
          expression: currentExpression,
          result,
          type: mode === AppMode.CAS ? 'cas' : 'calc'
        };

        setHistory(prev => [...prev, newItem]);
        setInput(''); 
      } catch (err) {
        setHistory(prev => [...prev, {
          id: Date.now().toString(),
          expression: input,
          result: "Error",
          type: 'error'
        }]);
      } finally {
        setLoading(false);
        setModifier(ModifierState.NONE);
      }
      return;
    }

    // 5. Handle Input Appending
    let charToAdd = key.value;
    
    // Apply Shift/Alpha overrides
    if (modifier === ModifierState.SHIFT && key.shiftValue) {
      charToAdd = key.shiftValue;
    } else if (modifier === ModifierState.ALPHA && key.alphaValue) {
      charToAdd = key.alphaValue;
    } else if (modifier === ModifierState.SHIFT && key.shiftLabel) {
      charToAdd = key.shiftLabel; 
    }

    // Append text
    setInput(prev => prev + charToAdd);
    setModifier(ModifierState.NONE); // Reset modifier after one key press
  };

  // Special handler to launch apps from the screen menu
  const handleAppLaunch = (targetMode: AppMode) => {
      setMode(targetMode);
  };

  return (
    <div className="min-h-screen bg-zinc-900 flex items-center justify-center p-4">
      <div className="w-full max-w-[400px] flex flex-col shadow-2xl rounded-3xl overflow-hidden bg-zinc-800 border border-zinc-700">
        
        {/* Branding */}
        <div className="bg-zinc-800 p-3 text-center border-b border-zinc-700 shadow-md z-10">
            <h1 className="text-zinc-400 font-bold tracking-widest text-sm uppercase">HP Prime <span className="text-orange-500 text-xs normal-case tracking-normal">Aero / Web</span></h1>
        </div>

        {/* Screen */}
        <div className="p-2 pb-0">
           <Screen 
             input={input} 
             history={history} 
             mode={mode} 
             loading={loading}
             onSetInput={setInput}
             onLaunchApp={handleAppLaunch}
           />
        </div>

        {/* Keypad */}
        <div className="bg-zinc-800">
           <Keypad 
             onKeyPress={handleKeyPress}
             modifier={modifier}
           />
        </div>
      </div>
      
      {/* Help / Footer */}
      <div className="fixed bottom-4 right-4 text-zinc-500 text-xs max-w-xs text-right hidden md:block">
        <p>Shift = Orange | Alpha = Blue</p>
        <p>Use CAS mode for symbolic math</p>
        <p>Press PLOT for 2D/3D Graphs</p>
      </div>
    </div>
  );
};

export default App;
