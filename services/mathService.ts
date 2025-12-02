
import * as math from 'mathjs';
import { GoogleGenAI } from "@google/genai";

// Initialize Gemini
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

/**
 * Evaluates a mathematical expression locally using mathjs.
 */
export const evaluateLocal = (expression: string): string => {
  try {
    // Replace visual symbols with mathjs compatible ones
    let cleanExpr = expression
      .replace(/×/g, '*')
      .replace(/÷/g, '/')
      .replace(/π/g, 'pi')
      .replace(/√/g, 'sqrt');

    const result = math.evaluate(cleanExpr);
    
    if (typeof result === 'number') {
      return parseFloat(result.toPrecision(10)).toString();
    }
    return result.toString();
  } catch (e) {
    throw new Error("Syntax Error");
  }
};

/**
 * Uses Gemini to solve symbolic math.
 */
export const evaluateCAS = async (expression: string): Promise<string> => {
  try {
    const model = 'gemini-2.5-flash'; 
    const prompt = `
      You are the CAS (Computer Algebra System) module of a high-end engineering calculator (HP Prime).
      Solve the following mathematical expression or engineering problem.
      
      Input: "${expression}"
      
      Rules:
      1. Return ONLY the final mathematical result or the symbolic solution.
      2. If it is a calculus problem (derivative/integral), show the symbolic result (e.g., "2x + C").
      3. Use standard mathematical notation.
      4. Do not add markdown like \`\`\`.
    `;

    const response = await ai.models.generateContent({
      model: model,
      contents: prompt,
    });

    return response.text.trim();
  } catch (error) {
    console.error("CAS Error:", error);
    return "CAS Connectivity Error";
  }
};

/**
 * Generate 2D plot points for a given function f(x).
 */
export const generatePlotData = (expression: string, range = [-10, 10], steps = 50) => {
  const data: { x: number; y: number | null }[] = [];
  const stepSize = (range[1] - range[0]) / steps;

  // Clean expression for compilation
  let cleanExpr = expression.replace(/y\s*=/g, '').trim();
  if (!cleanExpr) cleanExpr = 'x'; // Default

  try {
    const compiled = math.compile(cleanExpr);
    for (let x = range[0]; x <= range[1]; x += stepSize) {
      try {
        const y = compiled.evaluate({ x });
        if (typeof y === 'number' && isFinite(y)) {
          data.push({ x: parseFloat(x.toFixed(2)), y });
        } else {
          data.push({ x: parseFloat(x.toFixed(2)), y: null });
        }
      } catch {
        data.push({ x: parseFloat(x.toFixed(2)), y: null });
      }
    }
  } catch (e) {
    console.error("Graph compile error", e);
    return [];
  }
  return data;
};

/**
 * Generate 3D Mesh Data for z = f(x, y)
 */
export const generate3DPlotData = (expression: string, range = 2, steps = 15) => {
  const points: {x: number, y: number, z: number}[] = [];
  let cleanExpr = expression.replace(/z\s*=/g, '').trim();
  if (!cleanExpr) cleanExpr = 'sin(x)*cos(y)'; // Demo function

  try {
    const compiled = math.compile(cleanExpr);
    const stepSize = (range * 2) / steps;

    for (let x = -range; x <= range; x += stepSize) {
      for (let y = -range; y <= range; y += stepSize) {
        try {
          const z = compiled.evaluate({ x, y });
          if (typeof z === 'number' && isFinite(z)) {
            points.push({ x, y, z });
          }
        } catch {}
      }
    }
  } catch (e) {
    return [];
  }
  return points;
};
