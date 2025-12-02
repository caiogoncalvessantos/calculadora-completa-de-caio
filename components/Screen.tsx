
import React, { useState, useEffect, useRef } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { AppMode, HistoryItem } from '../types';
import { Calculator, Zap, Grid, Database, Settings, Plane, Flame, Box, Activity, Share2, Layers, Gauge, Scale, Users, FileText } from 'lucide-react';
import { generatePlotData, generate3DPlotData } from '../services/mathService';

interface ScreenProps {
  input: string;
  history: HistoryItem[];
  mode: AppMode;
  loading: boolean;
  onSetInput: (val: string) => void;
  onLaunchApp: (mode: AppMode) => void;
}

// --- Engineering Data Structures ---

type FormulaField = {
  id: string;
  label: string;
  unit: string;
  placeholder: string;
  defaultValue?: string;
};

type EngineeringModule = {
  id: string;
  name: string;
  fields: FormulaField[];
  calculate: (values: Record<string, number>) => { result: number; unit: string; details?: string };
};

// --- HELPER: BRAZILIAN TAX CALCULATIONS (2024 Estimates) ---
const calcINSS = (gross: number): number => {
  let inss = 0;
  if (gross <= 1412.00) inss = gross * 0.075;
  else if (gross <= 2666.68) inss = (1412 * 0.075) + ((gross - 1412) * 0.09);
  else if (gross <= 4000.03) inss = (1412 * 0.075) + ((2666.68 - 1412) * 0.09) + ((gross - 2666.68) * 0.12);
  else if (gross <= 7786.02) inss = (1412 * 0.075) + ((2666.68 - 1412) * 0.09) + ((4000.03 - 2666.68) * 0.12) + ((gross - 4000.03) * 0.14);
  else inss = (1412 * 0.075) + ((2666.68 - 1412) * 0.09) + ((4000.03 - 2666.68) * 0.12) + ((7786.02 - 4000.03) * 0.14);
  return inss;
};

const calcIRRF = (base: number): number => {
  if (base <= 2259.20) return 0;
  if (base <= 2826.65) return (base * 0.075) - 169.44;
  if (base <= 3751.05) return (base * 0.15) - 381.44;
  if (base <= 4664.68) return (base * 0.225) - 662.77;
  return (base * 0.275) - 896.00;
};

// --- RH MODULES ---

const RH_MODULES: EngineeringModule[] = [
  {
    id: 'folha_pgto',
    name: 'Folha Pgto',
    fields: [
      { id: 'salario', label: 'Salário Bruto', unit: 'R$', placeholder: '3000' },
      { id: 'dependentes', label: 'Dependentes', unit: 'qtd', placeholder: '0' },
      { id: 'outros_desc', label: 'Outros Desc.', unit: 'R$', placeholder: '0' }
    ],
    calculate: (v) => {
      const inss = calcINSS(v.salario);
      const baseIRRF = v.salario - inss - (v.dependentes * 189.59);
      const irrf = calcIRRF(baseIRRF > 0 ? baseIRRF : 0);
      const liquido = v.salario - inss - irrf - v.outros_desc;
      return { 
        result: liquido, 
        unit: 'R$ Líquido', 
        details: `INSS: -${inss.toFixed(2)} | IRRF: -${irrf.toFixed(2)}` 
      };
    }
  },
  {
    id: 'ferias',
    name: 'Férias',
    fields: [
      { id: 'salario', label: 'Salário', unit: 'R$', placeholder: '3000' },
      { id: 'dias', label: 'Dias Gozo', unit: 'dias', placeholder: '30' },
      { id: 'venda', label: 'Abono (dias)', unit: 'dias', placeholder: '0' }
    ],
    calculate: (v) => {
      const valorDia = v.salario / 30;
      const valorFerias = valorDia * v.dias;
      const umTeco = valorFerias / 3;
      const abono = v.venda * valorDia;
      const umTecoAbono = abono / 3;
      const bruto = valorFerias + umTeco + abono + umTecoAbono;
      
      const inss = calcINSS(bruto); 
      const liquido = bruto - inss; 

      return { 
        result: liquido, 
        unit: 'R$ Líquido (Est)', 
        details: `Bruto: ${bruto.toFixed(2)} | 1/3: ${(umTeco+umTecoAbono).toFixed(2)}` 
      };
    }
  },
  {
    id: 'rescisao',
    name: 'Rescisão',
    fields: [
      { id: 'salario', label: 'Salário', unit: 'R$', placeholder: '3000' },
      { id: 'saldo_dias', label: 'Saldo Dias', unit: 'dias', placeholder: '15' },
      { id: 'aviso', label: 'Aviso ($)', unit: 'R$', placeholder: '0' },
      { id: 'ferias_venc', label: 'Férias Venc.', unit: '1=S', placeholder: '0' }
    ],
    calculate: (v) => {
      const saldoSalario = (v.salario / 30) * v.saldo_dias;
      const feriasProp = (v.salario / 12) * 1 + (v.salario / 12) / 3; 
      const feriasVencidas = v.ferias_venc === 1 ? v.salario + (v.salario/3) : 0;
      const decimoTerc = (v.salario / 12) * 1; 
      
      const total = saldoSalario + v.aviso + feriasProp + feriasVencidas + decimoTerc;
      
      return { 
        result: total, 
        unit: 'R$ Bruto Est.', 
        details: `Saldo: ${saldoSalario.toFixed(0)} | Fér+1/3: ${(feriasProp+feriasVencidas).toFixed(0)}` 
      };
    }
  },
  {
    id: 'horas_extras',
    name: 'Hr Extra/Not',
    fields: [
      { id: 'salario', label: 'Salário', unit: 'R$', placeholder: '3000' },
      { id: 'horas_trab', label: 'Hrs Mês', unit: 'h', placeholder: '220' },
      { id: 'qtd_he50', label: 'Qtd HE 50%', unit: 'h', placeholder: '0' },
      { id: 'qtd_not', label: 'Qtd Noturna', unit: 'h', placeholder: '0' }
    ],
    calculate: (v) => {
      const valorHora = v.salario / v.horas_trab;
      const he50 = v.qtd_he50 * (valorHora * 1.5);
      const adNoturno = v.qtd_not * (valorHora * 0.20);
      
      const total = he50 + adNoturno;
      
      return { 
        result: total, 
        unit: 'R$ Adicional', 
        details: `HE 50%: ${he50.toFixed(2)} | Not: ${adNoturno.toFixed(2)}` 
      };
    }
  },
  {
    id: 'fgts',
    name: 'FGTS/Multa',
    fields: [
      { id: 'salario', label: 'Salário Base', unit: 'R$', placeholder: '3000' },
      { id: 'saldo_atual', label: 'Saldo Atual', unit: 'R$', placeholder: '10000' },
      { id: 'tipo', label: '1=Mensal 2=Multa', unit: 'tipo', placeholder: '1' }
    ],
    calculate: (v) => {
      if (v.tipo === 2) {
        // Multa 40% + 10% Contribuição Social (total 50% often calculated, but 40% goes to employee)
        const multa = v.saldo_atual * 0.40;
        return {
          result: multa + v.saldo_atual,
          unit: 'R$ Saque',
          details: `Multa 40%: ${multa.toFixed(2)}`
        };
      }
      const mensal = v.salario * 0.08;
      return { 
        result: mensal, 
        unit: 'R$ Depósito', 
        details: '8% do Salário' 
      };
    }
  },
  {
    id: 'decimo',
    name: '13º Salário',
    fields: [
      { id: 'salario', label: 'Salário', unit: 'R$', placeholder: '3000' },
      { id: 'meses', label: 'Meses Trab.', unit: 'meses', placeholder: '12' },
      { id: 'parcela', label: 'Parcela (1/2)', unit: '#', placeholder: '1' }
    ],
    calculate: (v) => {
      const integral = (v.salario / 12) * v.meses;
      if (v.parcela === 1) {
        return { result: integral / 2, unit: 'R$ 1ª Parc', details: 'Sem descontos' };
      }
      const inss = calcINSS(integral);
      const irrf = calcIRRF(integral - inss);
      const liquido = integral - (integral/2) - inss - irrf;
      return { 
        result: liquido, 
        unit: 'R$ 2ª Parc', 
        details: `Desc: -${(inss+irrf).toFixed(2)}` 
      };
    }
  }
];

// --- ACCOUNTING MODULES ---

const ACCOUNTING_MODULES: EngineeringModule[] = [
  {
    id: 'simples_nac',
    name: 'Simples Nac.',
    fields: [
      { id: 'faturamento', label: 'Faturamento', unit: 'R$', placeholder: '50000' },
      { id: 'aliquota', label: 'Alíquota Ef.', unit: '%', placeholder: '6' }, 
      { id: 'deducao', label: 'Dedução', unit: 'R$', placeholder: '0' }
    ],
    calculate: (v) => {
      const imposto = (v.faturamento * (v.aliquota / 100)) - v.deducao;
      return { 
        result: imposto, 
        unit: 'R$ DAS', 
        details: `Líquido: ${(v.faturamento - imposto).toFixed(2)}` 
      };
    }
  },
  {
    id: 'lucro_presumido',
    name: 'L. Presumido',
    fields: [
      { id: 'faturamento', label: 'Fat. Trim.', unit: 'R$', placeholder: '100000' },
      { id: 'ramo', label: '1=Serv 2=Com', unit: 'tipo', placeholder: '1' }
    ],
    calculate: (v) => {
      // Presunção: Serviço 32%, Comércio 8%
      const base = v.ramo === 1 ? 0.32 : 0.08;
      const baseCalc = v.faturamento * base;
      const irpj = baseCalc * 0.15; // 15% base
      const csll = baseCalc * 0.09; // 9% base
      const pis = v.faturamento * 0.0065; // 0.65% cumulativo
      const cofins = v.faturamento * 0.03; // 3% cumulativo
      
      const total = irpj + csll + pis + cofins;
      return {
        result: total,
        unit: 'R$ Tot. Imp.',
        details: `IR+CS: ${(irpj+csll).toFixed(0)} | PIS+COF: ${(pis+cofins).toFixed(0)}`
      };
    }
  },
  {
    id: 'juros_compostos',
    name: 'Juros Comp.',
    fields: [
      { id: 'pv', label: 'Principal', unit: 'R$', placeholder: '1000' },
      { id: 'i', label: 'Taxa Mensal', unit: '%', placeholder: '1' },
      { id: 'n', label: 'Meses', unit: 'm', placeholder: '12' }
    ],
    calculate: (v) => {
      const montante = v.pv * Math.pow((1 + v.i / 100), v.n);
      const juros = montante - v.pv;
      return { 
        result: montante, 
        unit: 'R$ Final', 
        details: `Juros: ${juros.toFixed(2)}` 
      };
    }
  },
  {
    id: 'markup',
    name: 'Preço/Markup',
    fields: [
      { id: 'custo', label: 'Custo', unit: 'R$', placeholder: '50' },
      { id: 'margem', label: 'Margem Des.', unit: '%', placeholder: '30' },
      { id: 'impostos', label: 'Impostos', unit: '%', placeholder: '10' }
    ],
    calculate: (v) => {
      const divisor = 1 - ((v.margem + v.impostos) / 100);
      if (divisor <= 0) return { result: 0, unit: 'Erro', details: 'Margem > 100%' };
      
      const precoVenda = v.custo / divisor;
      const lucro = precoVenda * (v.margem / 100);
      
      return { 
        result: precoVenda, 
        unit: 'R$ Venda', 
        details: `Lucro Líq: ${lucro.toFixed(2)}` 
      };
    }
  },
  {
    id: 'breakeven',
    name: 'Pto Equilíbrio',
    fields: [
      { id: 'fixo', label: 'Custo Fixo', unit: 'R$', placeholder: '10000' },
      { id: 'preco', label: 'Preço Unit.', unit: 'R$', placeholder: '100' },
      { id: 'variavel', label: 'Custo Var.', unit: 'R$', placeholder: '40' }
    ],
    calculate: (v) => {
      const margemContribuicao = v.preco - v.variavel;
      if (margemContribuicao <= 0) return { result: 0, unit: 'Erro', details: 'Margem Negativa' };
      
      const qtd = v.fixo / margemContribuicao;
      const receita = qtd * v.preco;
      
      return { 
        result: qtd, 
        unit: 'Unidades', 
        details: `Receita Min: R$ ${receita.toFixed(0)}` 
      };
    }
  },
  {
    id: 'financiamento',
    name: 'Financ (PMT)',
    fields: [
      { id: 'pv', label: 'Valor Financ.', unit: 'R$', placeholder: '50000' },
      { id: 'i', label: 'Taxa Mensal', unit: '%', placeholder: '1.5' },
      { id: 'n', label: 'Meses', unit: 'n', placeholder: '48' }
    ],
    calculate: (v) => {
      const i = v.i / 100;
      const pmt = v.pv * ( (i * Math.pow(1+i, v.n)) / (Math.pow(1+i, v.n) - 1) );
      const totalPago = pmt * v.n;
      
      return { 
        result: pmt, 
        unit: 'R$ Parcela', 
        details: `Total: ${totalPago.toFixed(2)}` 
      };
    }
  }
];

// --- AERONAUTICAL ENGINEERING MODULES (Existing) ---

const AERO_MODULES: EngineeringModule[] = [
  // 1. ATMOSPHERE
  {
    id: 'isa_atmos',
    name: 'ISA Atmos',
    fields: [
      { id: 'h', label: 'Alt (h)', unit: 'ft', placeholder: '0' },
    ],
    calculate: (v) => {
      // ISA Model (using feet input converted to meters)
      const meters = v.h * 0.3048;
      const T0 = 288.15, P0 = 1013.25, L = 0.0065;
      if (meters > 11000) return { result: 0, unit: 'Err', details: 'Only Troposphere' };
      
      const T = T0 - L * meters;
      const P = P0 * Math.pow(1 - (L * meters) / T0, 5.255);
      const a = Math.sqrt(1.4 * 287.05 * T); // Speed of Sound
      
      return { result: a / 0.51444, unit: 'kt (SoS)', details: `T: ${T.toFixed(1)}K | P: ${P.toFixed(0)}hPa` };
    }
  },
  // 2. MACH NUMBER & CRITICAL MACH
  {
    id: 'mach_crit',
    name: 'Mach Crit',
    fields: [
      { id: 'mcrit', label: 'M Straight', unit: 'Mach', placeholder: '0.75' },
      { id: 'sweep', label: 'Sweep (Λ)', unit: 'deg', placeholder: '30' }
    ],
    calculate: (v) => {
      // Formula: Mcrit_sweep = Mcrit / cos(sweep)
      const rad = (v.sweep * Math.PI) / 180;
      const mSweep = v.mcrit / Math.cos(rad);
      return { result: mSweep, unit: 'Mach', details: `Gain: +${(mSweep - v.mcrit).toFixed(3)} Mach` };
    }
  },
  // 3. LIFT
  {
    id: 'lift_eq',
    name: 'Lift (L)',
    fields: [
      { id: 'rho', label: 'Dens (ρ)', unit: 'kg/m³', placeholder: '1.225' },
      { id: 'v', label: 'Vel (V)', unit: 'm/s', placeholder: '50' },
      { id: 's', label: 'Area (S)', unit: 'm²', placeholder: '20' },
      { id: 'cl', label: 'CL', unit: '-', placeholder: '1.2' }
    ],
    calculate: (v) => {
      const L = 0.5 * v.rho * Math.pow(v.v, 2) * v.s * v.cl;
      return { result: L, unit: 'N', details: `Dyn P: ${(0.5*v.rho*v.v*v.v).toFixed(0)} Pa` };
    }
  }
];

// --- PERFORMANCE MODULES ---

const PERF_MODULES: EngineeringModule[] = [
  {
    id: 'landing_dist',
    name: 'LDR Calc',
    fields: [
      { id: 'actual', label: 'Actual Dist', unit: 'm', placeholder: '1000' }
    ],
    calculate: (v) => {
      // Dry = Actual * 1.67
      // Wet = Dry * 1.15 (or Actual * 1.92)
      const dry = v.actual * 1.67;
      const wet = dry * 1.15;
      return { result: dry, unit: 'm (Dry)', details: `Wet Req: ${wet.toFixed(0)}m` };
    }
  },
  {
    id: 'climb_grad',
    name: '2nd Seg.',
    fields: [
      { id: 'engines', label: 'Engines', unit: '2/3/4', placeholder: '2' },
      { id: 'rise', label: 'Rise', unit: 'ft', placeholder: '240' },
      { id: 'run', label: 'Run', unit: 'ft', placeholder: '10000' }
    ],
    calculate: (v) => {
      const gradient = (v.rise / v.run) * 100;
      let min = 2.4;
      if (v.engines === 3) min = 2.7;
      if (v.engines === 4) min = 3.0;
      
      const pass = gradient >= min;
      return { result: gradient, unit: '%', details: `${pass ? 'PASS' : 'FAIL'} (Min ${min}%)` };
    }
  },
  {
    id: 'turn_perf',
    name: 'Turn Rad',
    fields: [
      { id: 'v', label: 'TAS', unit: 'kt', placeholder: '250' },
      { id: 'bank', label: 'Bank', unit: 'deg', placeholder: '25' }
    ],
    calculate: (v) => {
      const v_ms = v.v * 0.5144;
      const g = 9.81;
      const rad = (v.bank * Math.PI) / 180;
      const R = Math.pow(v_ms, 2) / (g * Math.tan(rad));
      return { result: R, unit: 'm', details: `Diam: ${(R*2).toFixed(0)}m` };
    }
  }
];

// --- WEIGHT & BALANCE MODULES ---

const WNB_MODULES: EngineeringModule[] = [
  {
    id: 'cg_calc_basic',
    name: 'CG Calc',
    fields: [
      { id: 'w_empty', label: 'Empty W', unit: 'kg', placeholder: '5600' },
      { id: 'm_empty', label: 'Empty Mom', unit: 'kg.m', placeholder: '40200' },
      { id: 'w_load', label: 'Load W', unit: 'kg', placeholder: '2160' },
      { id: 'm_load', label: 'Load Mom', unit: 'kg.m', placeholder: '17140' }
    ],
    calculate: (v) => {
      const totalW = v.w_empty + v.w_load;
      const totalM = v.m_empty + v.m_load;
      const cg = totalM / totalW;
      return { result: cg, unit: 'm (Ref)', details: `Tot W: ${totalW}kg` };
    }
  },
  {
    id: 'mac_percent',
    name: '% MAC',
    fields: [
      { id: 'cg', label: 'CG Loc', unit: 'm', placeholder: '7.39' },
      { id: 'lemac', label: 'LEMAC', unit: 'm', placeholder: '6.5' },
      { id: 'mac', label: 'MAC Len', unit: 'm', placeholder: '2.0' }
    ],
    calculate: (v) => {
      // Formula: (CG - LEMAC) / MAC * 100
      const pct = ((v.cg - v.lemac) / v.mac) * 100;
      return { result: pct, unit: '% MAC', details: 'Mean Aero Chord' };
    }
  },
  {
    id: 'moment_arm',
    name: 'Moment',
    fields: [
      { id: 'weight', label: 'Weight', unit: 'kg', placeholder: '160' },
      { id: 'arm', label: 'Arm', unit: 'm', placeholder: '4.0' }
    ],
    calculate: (v) => {
      return { result: v.weight * v.arm, unit: 'kg.m', details: 'Force x Dist' };
    }
  }
];

const THERMO_MODULES: EngineeringModule[] = [
  {
    id: 'ideal_gas',
    name: 'Ideal Gas',
    fields: [
      { id: 'n', label: 'Moles (n)', unit: 'mol', placeholder: '1' },
      { id: 'temp', label: 'Temp (T)', unit: 'K', placeholder: '300' },
      { id: 'vol', label: 'Vol (V)', unit: 'm³', placeholder: '0.02' },
      { id: 'R', label: 'Const (R)', unit: 'J/molK', defaultValue: '8.314', placeholder: '8.314' }
    ],
    calculate: (v) => {
      const P = (v.n * v.R * v.temp) / v.vol;
      return { result: P, unit: 'Pa', details: `${(P/101325).toFixed(2)} atm` };
    }
  },
  {
    id: 'carnot',
    name: 'Carnot Eff',
    fields: [
      { id: 'th', label: 'T Hot', unit: 'K', placeholder: '500' },
      { id: 'tc', label: 'T Cold', unit: 'K', placeholder: '300' }
    ],
    calculate: (v) => {
      const eff = 1 - (v.tc / v.th);
      return { result: eff * 100, unit: '%' };
    }
  }
];

// --- 3D Graphing Component ---

const Graph3DView: React.FC<{ input: string }> = ({ input }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [angle, setAngle] = useState(0);

  useEffect(() => {
    const points = generate3DPlotData(input || 'sin(x)*cos(y)', 3, 15);
    let animationId: number;

    const render = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const w = canvas.width;
      const h = canvas.height;
      
      // Clear
      ctx.fillStyle = '#0f172a'; // Slate-900
      ctx.fillRect(0, 0, w, h);

      // Simple Isometric Projection
      const project = (x: number, y: number, z: number) => {
        const rad = angle * Math.PI / 180;
        const xr = x * Math.cos(rad) - y * Math.sin(rad);
        const yr = x * Math.sin(rad) + y * Math.cos(rad);
        
        // Iso transform
        const screenX = w/2 + (xr - yr) * 20;
        const screenY = h/2 + (xr + yr) * 10 - z * 30;
        return { x: screenX, y: screenY };
      };

      // Draw Grid
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 0.5;
      
      points.forEach(p => {
        const sc = project(p.x, p.y, p.z);
        // Draw point
        const depth = (p.x * Math.sin(angle*Math.PI/180) + p.y * Math.cos(angle*Math.PI/180));
        const size = Math.max(1, 3 + depth);
        const alpha = Math.max(0.2, (depth + 3) / 6);
        
        ctx.fillStyle = `rgba(56, 189, 248, ${alpha})`; // Sky blue
        ctx.beginPath();
        ctx.arc(sc.x, sc.y, size/2, 0, Math.PI * 2);
        ctx.fill();
      });

      // Axis
      const origin = project(0,0,0);
      ctx.strokeStyle = '#ef4444';
      ctx.beginPath(); ctx.moveTo(origin.x, origin.y); 
      const xEnd = project(2,0,0); ctx.lineTo(xEnd.x, xEnd.y); ctx.stroke();

      ctx.strokeStyle = '#22c55e';
      ctx.beginPath(); ctx.moveTo(origin.x, origin.y); 
      const yEnd = project(0,2,0); ctx.lineTo(yEnd.x, yEnd.y); ctx.stroke();

      ctx.strokeStyle = '#3b82f6';
      ctx.beginPath(); ctx.moveTo(origin.x, origin.y); 
      const zEnd = project(0,0,2); ctx.lineTo(zEnd.x, zEnd.y); ctx.stroke();

      setAngle(a => (a + 0.5) % 360);
      animationId = requestAnimationFrame(render);
    };

    render();
    return () => cancelAnimationFrame(animationId);
  }, [input, angle]); // Rerender on input change

  return (
    <div className="h-full w-full relative bg-slate-900">
      <div className="absolute top-2 left-2 text-[10px] text-slate-400 font-mono z-10">
        Plot: z = {input || 'sin(x)*cos(y)'}
      </div>
      <canvas 
        ref={canvasRef} 
        width={320} 
        height={240} 
        className="w-full h-full object-contain"
      />
    </div>
  );
};


// --- Main Component ---

const Screen: React.FC<ScreenProps> = ({ input, history, mode, loading, onSetInput, onLaunchApp }) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  
  // Engineering App State
  const [activeModuleIndex, setActiveModuleIndex] = useState(0);
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [calcResult, setCalcResult] = useState<{ result: string; unit: string; details?: string } | null>(null);

  // Auto-scroll to bottom of history
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [history]);

  // Reset form when switching apps
  useEffect(() => {
    setActiveModuleIndex(0);
    setFormValues({});
    setCalcResult(null);
  }, [mode]);

  // --- Helpers ---
  
  const handleFormChange = (id: string, value: string) => {
    setFormValues(prev => ({ ...prev, [id]: value }));
  };

  const handleCalculate = (module: EngineeringModule) => {
    const numericValues: Record<string, number> = {};
    for (const field of module.fields) {
      numericValues[field.id] = parseFloat(formValues[field.id] || field.defaultValue || field.placeholder || '0');
    }
    
    try {
      const res = module.calculate(numericValues);
      setCalcResult({
        result: res.result.toLocaleString(undefined, { maximumFractionDigits: 4 }),
        unit: res.unit,
        details: res.details
      });
    } catch (e) {
      setCalcResult({ result: 'Error', unit: '' });
    }
  };

  const renderHeader = () => (
    <div className="h-6 bg-zinc-800 text-white text-[10px] flex items-center justify-between px-2 font-semibold select-none">
      <div className="flex items-center gap-2">
        <span className={`${mode === AppMode.CAS ? 'text-red-400' : 'text-cyan-400'}`}>
          {mode.replace('APP_', '').replace('GRAPH_', 'PLOT ')}
        </span>
        <span className="text-zinc-500">|</span>
        <span>RAD</span>
      </div>
      <div className="flex items-center gap-2">
        <span>{new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
        <div className="w-3 h-1.5 bg-green-500 rounded-[1px]"></div>
      </div>
    </div>
  );

  const renderHomeOrCAS = () => (
    <div className="flex flex-col h-full bg-white text-black font-mono relative">
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-2 calc-scroll space-y-2 pb-10">
        {history.length === 0 && (
          <div className="text-gray-400 text-xs mt-4 text-center font-sans">
            HP Prime Aeronautics<br />
            {mode === AppMode.CAS ? 'CAS Engine Active' : 'Ready'}
          </div>
        )}
        {history.map((item) => (
          <div key={item.id} className="border-b border-gray-100 pb-1 mb-1 animate-fadeIn">
            <div className="text-right text-gray-500 text-xs mb-0.5 font-sans">{item.expression}</div>
            <div className={`text-right text-lg font-semibold ${item.type === 'error' ? 'text-red-500' : 'text-blue-900'}`}>
              {item.result}
            </div>
          </div>
        ))}
      </div>
      <div className="h-10 border-t-2 border-blue-500 bg-gray-50 flex items-center px-2 shrink-0">
        <span className="text-blue-600 mr-2 font-bold text-sm">▶</span>
        <input 
          type="text" 
          value={input}
          readOnly
          className="w-full bg-transparent outline-none text-lg font-mono text-black"
          placeholder={loading ? "Thinking..." : ""}
        />
        {loading && <Zap className="w-4 h-4 text-yellow-500 animate-pulse" />}
      </div>
    </div>
  );

  const renderGraph2D = () => {
    // Generate data from current input or default
    const expr = input.length > 0 ? input : 'x^2';
    const data = generatePlotData(expr);
    
    return (
      <div className="h-full bg-white flex flex-col relative">
        <div className="absolute top-2 left-2 z-10 bg-white/90 px-2 py-1 rounded text-xs border border-gray-200 shadow-sm font-mono text-blue-600">
          f(x) = {expr}
        </div>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 10, right: 10, bottom: 0, left: -20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
            <XAxis dataKey="x" type="number" domain={['auto', 'auto']} fontSize={10} tickLine={false} />
            <YAxis domain={['auto', 'auto']} fontSize={10} tickLine={false} />
            <Tooltip />
            <Line type="monotone" dataKey="y" stroke="#2563eb" strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    );
  };

  const renderAppsMenu = () => {
    const apps = [
      { id: 'fluid', label: 'Aero Eng', icon: <Plane size={24}/>, mode: AppMode.APP_AERO, color: 'bg-cyan-600' },
      { id: 'rh', label: 'RH Calc', icon: <Users size={24}/>, mode: AppMode.APP_RH, color: 'bg-pink-600' },
      { id: 'conta', label: 'Contab.', icon: <FileText size={24}/>, mode: AppMode.APP_ACCOUNTING, color: 'bg-emerald-600' },
      { id: 'perf', label: 'Perf.', icon: <Gauge size={24}/>, mode: AppMode.APP_PERF, color: 'bg-green-600' },
      { id: 'wnb', label: 'W & Bal', icon: <Scale size={24}/>, mode: AppMode.APP_WNB, color: 'bg-yellow-500' },
      { id: 'thermo', label: 'Thermo', icon: <Flame size={24}/>, mode: AppMode.APP_THERMO, color: 'bg-red-500' },
      { id: 'struct', label: 'Struct', icon: <Grid size={24}/>, mode: AppMode.APP_STRUCTURES, color: 'bg-orange-500' },
      { id: 'plot3d', label: '3D Plot', icon: <Box size={24}/>, mode: AppMode.GRAPH_3D, color: 'bg-indigo-600' },
      { id: 'plot2d', label: 'Func 2D', icon: <Activity size={24}/>, mode: AppMode.GRAPH_2D, color: 'bg-blue-500' },
      { id: 'cas', label: 'CAS', icon: <Calculator size={24}/>, mode: AppMode.CAS, color: 'bg-purple-500' },
    ];

    return (
      <div className="h-full bg-zinc-100 p-2 grid grid-cols-3 gap-2 overflow-y-auto content-start">
        {apps.map((app) => (
          <button 
            key={app.id}
            onClick={() => onLaunchApp(app.mode)}
            className="flex flex-col items-center justify-center gap-2 p-3 rounded-lg bg-white shadow-sm active:scale-95 border border-transparent hover:border-gray-300 transition-all aspect-square"
          >
            <div className={`w-12 h-12 ${app.color} rounded-xl flex items-center justify-center text-white shadow-md`}>
              {app.icon}
            </div>
            <span className="text-[10px] font-bold text-zinc-600 uppercase tracking-wide text-center leading-tight">{app.label}</span>
          </button>
        ))}
      </div>
    );
  };

  // Generic renderer for Engineering Apps
  const renderEngineeringApp = (title: string, modules: EngineeringModule[], themeColor: string) => {
    const activeModule = modules[activeModuleIndex];

    return (
      <div className="h-full bg-slate-50 flex flex-col font-sans">
        {/* Top Scrollable Tab Bar */}
        <div className={`flex overflow-x-auto whitespace-nowrap bg-white border-b ${themeColor} shadow-sm shrink-0 no-scrollbar`}>
           {modules.map((mod, idx) => (
             <button
                key={mod.id}
                onClick={() => { setActiveModuleIndex(idx); setCalcResult(null); }}
                className={`px-3 py-2 text-[10px] sm:text-xs font-bold uppercase tracking-wider transition-colors border-b-2
                  ${activeModuleIndex === idx ? `border-${themeColor.split('-')[2]} text-black bg-gray-50` : 'border-transparent text-gray-400 hover:text-gray-600'}
                `}
             >
               {mod.name}
             </button>
           ))}
        </div>

        {/* Input Form Area - Dense Mode */}
        <div className="flex-1 overflow-y-auto p-2">
           <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-3 mb-3">
             <h3 className={`text-[10px] font-bold uppercase ${themeColor.replace('border-b', 'text')}-700 opacity-80 mb-2 border-b border-gray-100 pb-1`}>
               {activeModule.name} Inputs
             </h3>
             
             <div className="space-y-1.5">
               {activeModule.fields.map((field) => (
                 <div key={field.id} className="flex items-center justify-between gap-2 text-sm">
                   <label className="text-[11px] font-semibold text-gray-600 w-1/3 leading-tight shrink-0">{field.label}</label>
                   <div className="flex flex-1 items-center max-w-[65%]">
                      <input 
                        type="number" 
                        className="w-full border border-gray-300 rounded-l px-2 py-1 text-xs focus:outline-none focus:border-blue-500 text-right h-7 bg-gray-50 focus:bg-white transition-colors"
                        placeholder={field.placeholder}
                        defaultValue={field.defaultValue}
                        onChange={(e) => handleFormChange(field.id, e.target.value)}
                      />
                      <span className="bg-gray-100 border border-l-0 border-gray-300 rounded-r px-1 text-[10px] text-gray-500 w-10 flex items-center justify-center h-7 shrink-0 font-medium">
                        {field.unit}
                      </span>
                   </div>
                 </div>
               ))}
             </div>
           </div>

           {/* Result Section - Compact */}
           <div className="flex items-center gap-2">
              <button 
                onClick={() => handleCalculate(activeModule)}
                className={`flex-1 py-2 rounded-lg text-white text-xs font-bold uppercase shadow-md active:scale-95 transition-transform ${themeColor.replace('border-b-', 'bg-')} h-10`}
              >
                Solve
              </button>

              {calcResult && (
                <div className="flex-[2] px-3 py-1 bg-zinc-800 rounded-lg border border-zinc-700 shadow-sm text-white flex flex-col justify-center h-10 overflow-hidden">
                  <div className="flex items-baseline justify-end gap-1.5">
                    <span className="text-lg font-mono font-bold text-green-400 truncate">{calcResult.result}</span>
                    <span className="text-[10px] text-zinc-400 shrink-0">{calcResult.unit}</span>
                  </div>
                  {calcResult.details && (
                    <div className="text-[9px] text-zinc-500 text-right truncate -mt-1">
                      {calcResult.details}
                    </div>
                  )}
                </div>
              )}
           </div>
        </div>
      </div>
    );
  };

  const renderStructuresApp = () => {
    return (
      <div className="h-full bg-white p-2 font-sans text-sm overflow-y-auto">
        <h3 className="font-bold border-b border-orange-200 pb-1 mb-2 text-orange-600 flex items-center gap-1.5 text-xs uppercase">
          <Grid size={14}/> Beam Calc
        </h3>
        
        <div className="bg-orange-50/50 p-2 rounded-lg border border-orange-100 space-y-2 mb-3">
          <div className="flex items-center justify-between gap-2">
            <label className="text-[11px] font-semibold text-gray-600">Length (m)</label>
            <input type="number" className="w-16 border border-orange-200 p-1 rounded bg-white text-right text-xs" placeholder="L" />
          </div>
          <div className="flex items-center justify-between gap-2">
            <label className="text-[11px] font-semibold text-gray-600">Load (kN)</label>
            <input type="number" className="w-16 border border-orange-200 p-1 rounded bg-white text-right text-xs" placeholder="P" />
          </div>
        </div>
        <button className="w-full bg-orange-600 text-white py-1.5 rounded shadow-sm text-xs font-bold uppercase hover:bg-orange-700 active:scale-95 transition-all">
          Calculate
        </button>
      </div>
    );
  };

  const renderContent = () => {
    switch (mode) {
      case AppMode.HOME:
      case AppMode.CAS:
        return renderHomeOrCAS();
      case AppMode.GRAPH_2D:
        return renderGraph2D();
      case AppMode.GRAPH_3D:
        return <Graph3DView input={input} />;
      case AppMode.APPS_MENU:
        return renderAppsMenu();
      case AppMode.APP_STRUCTURES:
        return renderStructuresApp();
      case AppMode.APP_AERO:
        return renderEngineeringApp('Aeronautics', AERO_MODULES, 'border-b-cyan-500');
      case AppMode.APP_THERMO:
        return renderEngineeringApp('Thermodynamics', THERMO_MODULES, 'border-b-red-500');
      case AppMode.APP_PERF:
        return renderEngineeringApp('Performance', PERF_MODULES, 'border-b-green-500');
      case AppMode.APP_WNB:
        return renderEngineeringApp('Weight & Balance', WNB_MODULES, 'border-b-yellow-500');
      case AppMode.APP_RH:
        return renderEngineeringApp('RH & Dept. Pessoal', RH_MODULES, 'border-b-pink-500');
      case AppMode.APP_ACCOUNTING:
        return renderEngineeringApp('Contabilidade', ACCOUNTING_MODULES, 'border-b-emerald-500');
      default:
        return renderHomeOrCAS();
    }
  };

  return (
    <div className="w-full h-[260px] sm:h-[400px] flex flex-col bg-zinc-900 rounded-t-xl overflow-hidden border-4 border-zinc-700 relative shadow-inner transition-[height] duration-300">
      {renderHeader()}
      <div className="flex-1 relative bg-white overflow-hidden">
         {renderContent()}
      </div>
      <div className="absolute inset-0 pointer-events-none bg-gradient-to-tr from-transparent to-white/5 opacity-50 z-20"></div>
    </div>
  );
};

export default Screen;
