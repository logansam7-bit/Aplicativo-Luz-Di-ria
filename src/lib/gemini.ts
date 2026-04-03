import { GoogleGenAI, Type, Modality } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export async function generateDailyDevotional(date: string) {
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Gere um devocional cristão para o dia ${date}. 
    O devocional deve incluir:
    1. Um título inspirador.
    2. Um versículo bíblico chave.
    3. A referência do versículo.
    4. Um texto de reflexão (aprox. 300 palavras).
    5. Uma oração curta.
    
    Responda em JSON.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          verse: { type: Type.STRING },
          reference: { type: Type.STRING },
          content: { type: Type.STRING },
          prayer: { type: Type.STRING }
        },
        required: ["title", "verse", "reference", "content", "prayer"]
      }
    }
  });

  return JSON.parse(response.text || "{}");
}

export async function generateAudio(text: string) {
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-preview-tts",
    contents: [{ parts: [{ text }] }],
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: 'Kore' },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  return base64Audio;
}

export async function searchBible(query: string) {
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Pesquise na Bíblia por: "${query}". 
    Retorne uma lista de versículos relacionados.
    Cada versículo deve ter: texto, referência e uma breve explicação de como se relaciona com a busca.
    Responda em JSON.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            verse: { type: Type.STRING },
            reference: { type: Type.STRING },
            explanation: { type: Type.STRING }
          },
          required: ["verse", "reference", "explanation"]
        }
      }
    }
  });

  return JSON.parse(response.text || "[]");
}
