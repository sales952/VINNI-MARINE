import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { successResponse, errorResponse } from '@/lib/api-response';

const SUPPORTED_LANGUAGES = ['ar', 'zh-CN', 'zh-TW', 'ru'];

async function translateText(text: string, targetLang: string): Promise<string> {
  try {
    if (!text || !targetLang) return text;

    const sourceLang = 'en';
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sourceLang}&tl=${targetLang}&dt=t&q=${encodeURIComponent(text)}`;
    
    const response = await fetch(url, {
      signal: AbortSignal.timeout(5000),
    });
    
    if (!response.ok) return text;
    
    const data = await response.json();
    
    if (data && data[0]) {
      return data[0].map((segment: any[]) => segment[0]).join('');
    }
    
    return text;
  } catch {
    return text;
  }
}

export async function POST(req: NextRequest) {
  try {
    requireAuth(req);
    const db = getDb();
    const { text, targetLang, sourceLang = 'en' } = await req.json();

    if (!text) return errorResponse('Text is required');
    if (!targetLang) return errorResponse('Target language is required');
    if (!SUPPORTED_LANGUAGES.includes(targetLang)) {
      return errorResponse(`Unsupported language. Supported: ${SUPPORTED_LANGUAGES.join(', ')}`);
    }

    // Check cache first
    const cached = db.prepare(
      'SELECT translatedText FROM translation_cache WHERE sourceText = ? AND sourceLang = ? AND targetLang = ?'
    ).get(text, sourceLang, targetLang) as any;

    if (cached) {
      return successResponse({ translatedText: cached.translatedText, fromCache: true });
    }

    const translatedText = await translateText(text, targetLang);

    // Cache the result
    db.prepare(
      'INSERT OR IGNORE INTO translation_cache (sourceText, sourceLang, targetLang, translatedText) VALUES (?, ?, ?, ?)'
    ).run(text, sourceLang, targetLang, translatedText);

    return successResponse({ translatedText, fromCache: false });
  } catch (error: any) {
    return errorResponse(error.message, 401);
  }
}
