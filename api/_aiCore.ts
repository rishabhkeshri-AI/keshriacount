import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

export interface ResultPayload {
  status: number;
  body: Record<string, unknown>;
}

// Lazily create clients so Vercel serverless functions read process.env per runtime invocation
function getAiClient(v1beta = false): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    ...(v1beta ? { apiVersion: 'v1beta' } : {}),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export const transcribeBodySchema = z.object({
  audioBase64: z.string().min(40).max(16_000_000),
  mimeType: z
    .string()
    .regex(/^audio\/(webm|wav|mp3|mpeg|ogg|mp4|m4a|x-m4a)(;.*)?$/i)
    .default('audio/webm'),
  languageHint: z.enum(['auto', 'hi', 'en', 'hinglish']).default('auto'),
});

const storeContextSchema = z
  .object({
    pnl: z
      .object({
        totalSales: z.number(),
        grossProfit: z.number(),
        shopExpenses: z.number(),
        netProfit: z.number(),
        personalExpenses: z.number(),
        totalSavings: z.number().optional(),
        netGstPayable: z.number(),
        cashCollected: z.number(),
        upiCollected: z.number(),
        creditSales: z.number(),
      })
      .optional(),
    inventory: z
      .array(
        z.object({
          name: z.string(),
          company: z.string().optional(),
          category: z.string(),
          quantity: z.number(),
          unit: z.string(),
          costPrice: z.number(),
          sellingPrice: z.number(),
          reorderLevel: z.number(),
        })
      )
      .max(80)
      .optional(),
    khata: z
      .array(
        z.object({
          name: z.string(),
          role: z.string(),
          balance: z.number(),
        })
      )
      .max(60)
      .optional(),
    recentTx: z
      .array(
        z.object({
          d: z.string(),
          t: z.string(),
          item: z.string(),
          amt: z.number(),
          party: z.string(),
          mode: z.string(),
        })
      )
      .max(15)
      .optional(),
    sheetTitles: z.array(z.string()).max(30).optional(),
  })
  .optional();

export const commandBodySchema = z.object({
  transcript: z.string().min(1).max(2000),
  languageHint: z.enum(['auto', 'hi', 'en', 'hinglish']).default('auto'),
  todayDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  storeContext: storeContextSchema,
});

export const voiceCommandBodySchema = z.object({
  audioBase64: z.string().min(40).max(16_000_000),
  mimeType: z
    .string()
    .regex(/^audio\/(webm|wav|mp3|mpeg|ogg|mp4|m4a|x-m4a)(;.*)?$/i)
    .default('audio/webm'),
  languageHint: z.enum(['auto', 'hi', 'en', 'hinglish']).default('auto'),
  todayDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  storeContext: storeContextSchema,
});

export const speakBodySchema = z.object({
  text: z.string().min(1).max(600),
  language: z.enum(['hi', 'en', 'hinglish']).default('en'),
});

export const scanBillBodySchema = z.object({
  imageBase64: z.string().min(80).max(18_000_000),
  mimeType: z
    .string()
    .regex(/^image\/(jpeg|jpg|png|webp|heic|heif)$/i)
    .default('image/jpeg'),
  todayDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

const BILL_SCAN_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    supplierName: { type: 'string' },
    supplierPhone: { type: 'string' },
    invoiceNo: { type: 'string' },
    billDate: { type: 'string' },
    totalAmount: { type: 'number' },
    gstAmount: { type: 'number' },
    paymentMode: { type: 'string', enum: ['cash', 'upi', 'bank', 'card', 'credit'] },
    notes: { type: 'string' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          company: { type: 'string' },
          category: {
            type: 'string',
            enum: ['sarees', 'suitings', 'kids_cloth', 'readymades', 'essentials', 'fabric_metre'],
          },
          subType: { type: 'string' },
          quantity: { type: 'number' },
          unit: { type: 'string', enum: ['pcs', 'metres', 'sets'] },
          costPrice: { type: 'number' },
          sellingPrice: { type: 'number' },
          gstRate: { type: 'number' },
          shelfLocation: { type: 'string' },
        },
        required: ['name', 'category', 'quantity', 'unit', 'costPrice', 'sellingPrice'],
      },
    },
  },
  required: ['supplierName', 'items'],
};

const AI_COMMAND_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    detectedLanguage: {
      type: 'string',
      enum: ['hi', 'en', 'hinglish'],
    },
    replyText: {
      type: 'string',
      description:
        'Concise, helpful spoken-style reply (1-2 sentences) in the SAME language the user spoke (Devanagari Hindi, Hinglish, or English).',
    },
    actions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          type: {
            type: 'string',
            enum: [
              'add_transaction',
              'update_stock',
              'create_spreadsheet',
              'append_spreadsheet_row',
              'settle_khata',
              'add_khata_entry',
              'navigate_view',
              'delete_last_transaction',
              'delete_transaction_by_query',
              'delete_stock_item_by_query',
              'download_pdf_backup',
            ],
          },
          txType: {
            type: 'string',
            enum: [
              'sale',
              'purchase',
              'shop_expense',
              'personal_expense',
              'udhar_payment',
              'savings',
              'savings_withdrawal',
            ],
          },
          category: {
            type: 'string',
            enum: [
              'sarees',
              'suitings',
              'kids_cloth',
              'readymades',
              'essentials',
              'fabric_metre',
              'personal',
              'shop_overhead',
              'savings',
            ],
          },
          itemName: { type: 'string' },
          company: { type: 'string' },
          quantity: { type: 'number' },
          unit: { type: 'string', enum: ['pcs', 'metres', 'sets'] },
          unitPrice: { type: 'number' },
          costPrice: { type: 'number' },
          gstRate: { type: 'number' },
          amount: { type: 'number' },
          paymentMode: { type: 'string', enum: ['cash', 'upi', 'bank', 'card', 'credit'] },
          partyName: { type: 'string' },
          customerAddress: { type: 'string' },
          customerPhone: { type: 'string' },
          address: { type: 'string' },
          notes: { type: 'string' },
          date: { type: 'string' },
          deltaQuantity: { type: 'number' },
          setQuantity: { type: 'number' },
          sellingPrice: { type: 'number' },
          supplier: { type: 'string' },
          shelfLocation: { type: 'string' },
          reorderLevel: { type: 'number' },
          title: { type: 'string' },
          description: { type: 'string' },
          columns: { type: 'array', items: { type: 'string' } },
          rowsJson: {
            type: 'string',
            description:
              'For create_spreadsheet or append_spreadsheet_row: JSON string encoding an array of row objects (or single row object for append) whose keys match columns.',
          },
          sheetTitle: { type: 'string' },
          role: { type: 'string', enum: ['customer', 'supplier'] },
          amountPaid: { type: 'number' },
          phone: { type: 'string' },
          query: { type: 'string' },
          view: {
            type: 'string',
            enum: ['overview', 'spreadsheet', 'pnl', 'inventory', 'savings', 'personal', 'khata', 'settings'],
          },
        },
        required: ['type'],
      },
    },
  },
  required: ['detectedLanguage', 'replyText', 'actions'],
};

const AI_VOICE_COMMAND_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    transcript: {
      type: 'string',
      description:
        'Accurate verbatim transcription of what the user said, preserving numbers, rupees, metres, pieces, names, phone numbers, addresses, and cloth store terms (Hindi, Hinglish, or English). Empty string if audio is silent.',
    },
    ...AI_COMMAND_RESPONSE_SCHEMA.properties,
  },
  required: ['transcript', 'detectedLanguage', 'replyText', 'actions'],
};

interface RawAction {
  type: string;
  txType?: string;
  category?: string;
  itemName?: string;
  company?: string;
  quantity?: number;
  unit?: string;
  unitPrice?: number;
  costPrice?: number;
  gstRate?: number;
  amount?: number;
  paymentMode?: string;
  partyName?: string;
  customerAddress?: string;
  customerPhone?: string;
  address?: string;
  notes?: string;
  date?: string;
  deltaQuantity?: number;
  setQuantity?: number;
  sellingPrice?: number;
  supplier?: string;
  shelfLocation?: string;
  reorderLevel?: number;
  title?: string;
  description?: string;
  columns?: string[];
  rowsJson?: string;
  sheetTitle?: string;
  role?: string;
  amountPaid?: number;
  phone?: string;
  query?: string;
  view?: string;
}

function normalizeMimeType(raw: string): string {
  const base = raw.split(';')[0].trim().toLowerCase();
  if (base === 'audio/m4a' || base === 'audio/x-m4a') return 'audio/mp4';
  if (base === 'audio/mpeg') return 'audio/mp3';
  return base;
}

function getApiErrorStatus(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (/PERMISSION_DENIED|API_KEY_INVALID|401|403/i.test(msg)) {
    return {
      status: 403,
      message: 'Please check your GEMINI_API_KEY environment variable and try again.',
    };
  }
  if (/RESOURCE_EXHAUSTED|429/i.test(msg)) {
    return {
      status: 429,
      message: 'API quota reached temporarily. Please wait a moment and try again.',
    };
  }
  return { status: 500, message: msg || 'Unexpected AI processing error.' };
}

function buildAccountantSystemInstruction(refDate: string, languageHint: string): string {
  return [
    'You are the advanced AI accountant and store manager for Shree Keshri Synthetics (family cloth store on High School Road, Simri Bakhtiyarpur, Saharsa, Bihar selling sarees, suitings, shirtings, kids cloth, readymades, dupattas, blouse pieces, uniforms, and fabric by the metre).',
    'Handle Hindi, Hinglish, and Indian English accurately, including compound multi-action commands in one sentence (e.g., record a sale + settle udhar + log shop expense all together as separate actions).',
    'Decode Indian number words precisely: "sawa"=1.25, "dedh"=1.5, "dhai"=2.5, "saade teen"=3.5, "paune"=x-0.25, "pachis sau"=2500, "paanch hajar"=5000, "dedh hajar"=1500, "das hajar"=10000, "ek lakh"=100000.',
    'Match item names closely to existing inventory items whenever possible so stock deducts accurately.',
    'Extract brand/mill name into company (e.g. Raymond, Siyaram, Kashi Looms, Laxmipati, Manyavar, Surat Silk), customer full address into customerAddress, and phone number into customerPhone whenever mentioned.',
    'MANDATORY: add_transaction for sale or purchase auto-updates matching inventory stock and credit khata — NEVER emit a duplicate update_stock for that same item unless user explicitly asks to set an exact stock count or edit its price/reorder/shelf/company.',
    'Use update_stock to add new SKUs (with company, category, unit, costPrice, sellingPrice, reorderLevel, supplier, shelfLocation), adjust stock directly (+ or -), set exact counts, or update prices.',
    'Separate personal/home expenses (ration, grocery, school fees, medical, travel, ghar ka kharch) as txType: "personal_expense" / category: "personal". Shop overheads (bijli/electricity, staff salary, rent/kiraya, freight/bhaada, packaging) as txType: "shop_expense" / category: "shop_overhead".',
    'SAVINGS / BACHAT: When the user says they saved money (e.g. "I saved 5000 today", "Aaj 5000 rupaye bachat mein daal do", "Move 3000 to savings"), emit add_transaction with txType: "savings", category: "savings", itemName: descriptive label like "Daily Savings", amount: value, paymentMode: "cash" or mentioned mode. When withdrawing from savings, use txType: "savings_withdrawal", category: "savings".',
    'When asked to create a spreadsheet (sheet banao, GST sheet, reorder list, margin report, udhar sheet, company stock sheet), emit create_spreadsheet populated with REAL calculated rows from the Store Snapshot.',
    'DELETING: When asked to undo the last entry emit delete_last_transaction. When asked to delete a specific accounting/savings/expense entry by item/party/company emit delete_transaction_by_query with query. When asked to delete a stock/inventory item (e.g. "delete Banarasi silk saree from stock", "remove Georgette saree"), emit delete_stock_item_by_query with query.',
    'When asked to download the database PDF backup, emit download_pdf_backup.',
    'When asked to open or view any section (overview, spreadsheet, pnl, inventory, savings, personal, khata, settings), emit navigate_view and summarize the exact numbers from Store Snapshot.',
    'Keep replyText crisp (1-2 short spoken-friendly sentences) in the SAME language the user spoke or typed. Never mention JSON or internal action names.',
    `Date: ${refDate}. Language hint: ${languageHint}.`,
  ].join(' ');
}

function normalizeStructuredActions(rawActions: RawAction[]): unknown[] {
  const normalized: unknown[] = [];

  for (const a of rawActions) {
    if (a.type === 'add_transaction' && a.itemName) {
      normalized.push({
        type: 'add_transaction',
        payload: {
          date: a.date,
          txType: a.txType || 'sale',
          category:
            a.category ||
            (a.txType === 'personal_expense'
              ? 'personal'
              : a.txType === 'shop_expense'
                ? 'shop_overhead'
                : a.txType === 'savings' || a.txType === 'savings_withdrawal'
                  ? 'savings'
                  : 'sarees'),
          itemName: a.itemName,
          company: a.company,
          quantity: typeof a.quantity === 'number' && a.quantity > 0 ? a.quantity : 1,
          unit: a.unit || 'pcs',
          unitPrice: typeof a.unitPrice === 'number' && a.unitPrice >= 0 ? a.unitPrice : 0,
          costPrice: typeof a.costPrice === 'number' ? a.costPrice : undefined,
          gstRate: typeof a.gstRate === 'number' ? a.gstRate : undefined,
          amount: typeof a.amount === 'number' && a.amount > 0 ? a.amount : undefined,
          paymentMode: a.paymentMode || 'cash',
          partyName: a.partyName,
          customerAddress: a.customerAddress || a.address,
          customerPhone: a.customerPhone || a.phone,
          notes: a.notes,
        },
      });
    } else if (a.type === 'update_stock' && a.itemName) {
      normalized.push({
        type: 'update_stock',
        payload: {
          itemName: a.itemName,
          company: a.company,
          deltaQuantity: typeof a.deltaQuantity === 'number' ? a.deltaQuantity : undefined,
          setQuantity: typeof a.setQuantity === 'number' ? a.setQuantity : undefined,
          costPrice: typeof a.costPrice === 'number' ? a.costPrice : undefined,
          sellingPrice: typeof a.sellingPrice === 'number' ? a.sellingPrice : undefined,
          category:
            a.category &&
            a.category !== 'personal' &&
            a.category !== 'shop_overhead' &&
            a.category !== 'savings'
              ? a.category
              : undefined,
          unit: a.unit,
          supplier: a.supplier,
          shelfLocation: a.shelfLocation,
          reorderLevel: a.reorderLevel,
        },
      });
    } else if (a.type === 'create_spreadsheet' && a.title) {
      let rows: Array<Record<string, string | number>> = [];
      if (a.rowsJson) {
        try {
          const parsed = JSON.parse(a.rowsJson);
          if (Array.isArray(parsed)) rows = parsed;
        } catch {
          rows = [];
        }
      }
      normalized.push({
        type: 'create_spreadsheet',
        payload: {
          title: a.title,
          description: a.description,
          columns:
            Array.isArray(a.columns) && a.columns.length > 0
              ? a.columns
              : ['Item', 'Qty', 'Amount (₹)'],
          rows,
        },
      });
    } else if (a.type === 'append_spreadsheet_row' && a.sheetTitle) {
      let row: Record<string, string | number> = {};
      if (a.rowsJson) {
        try {
          const parsed = JSON.parse(a.rowsJson);
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            row = parsed;
          } else if (Array.isArray(parsed) && parsed[0]) {
            row = parsed[0];
          }
        } catch {
          row = {};
        }
      }
      normalized.push({
        type: 'append_spreadsheet_row',
        payload: {
          sheetTitle: a.sheetTitle,
          row,
        },
      });
    } else if (a.type === 'settle_khata' && a.partyName && typeof a.amountPaid === 'number') {
      normalized.push({
        type: 'settle_khata',
        payload: {
          partyName: a.partyName,
          role: a.role === 'supplier' ? 'supplier' : 'customer',
          amountPaid: a.amountPaid,
          paymentMode: a.paymentMode || 'cash',
          notes: a.notes,
        },
      });
    } else if (a.type === 'add_khata_entry' && a.partyName && typeof a.amount === 'number') {
      normalized.push({
        type: 'add_khata_entry',
        payload: {
          partyName: a.partyName,
          role: a.role === 'supplier' ? 'supplier' : 'customer',
          phone: a.phone || a.customerPhone,
          address: a.address || a.customerAddress,
          amount: a.amount,
          notes: a.notes,
        },
      });
    } else if (a.type === 'navigate_view' && a.view) {
      normalized.push({
        type: 'navigate_view',
        payload: { view: a.view },
      });
    } else if (a.type === 'delete_last_transaction') {
      normalized.push({ type: 'delete_last_transaction', payload: {} });
    } else if (a.type === 'delete_transaction_by_query' && a.query) {
      normalized.push({
        type: 'delete_transaction_by_query',
        payload: { query: a.query },
      });
    } else if (a.type === 'delete_stock_item_by_query' && a.query) {
      normalized.push({
        type: 'delete_stock_item_by_query',
        payload: { query: a.query },
      });
    } else if (a.type === 'download_pdf_backup') {
      normalized.push({ type: 'download_pdf_backup', payload: {} });
    }
  }

  return normalized;
}

export function handleHealth(): ResultPayload {
  return {
    status: 200,
    body: { ok: true, hasGeminiKey: Boolean(process.env.GEMINI_API_KEY) },
  };
}

export async function handleTranscribe(rawBody: unknown): Promise<ResultPayload> {
  if (!process.env.GEMINI_API_KEY) {
    return { status: 500, body: { error: 'GEMINI_API_KEY is not configured.' } };
  }

  const parsed = transcribeBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return { status: 400, body: { error: 'Invalid audio payload.' } };
  }

  const { audioBase64, mimeType, languageHint } = parsed.data;
  const cleanMime = normalizeMimeType(mimeType);
  const hintClause =
    languageHint === 'hi'
      ? 'The speaker is speaking Hindi (possibly mixed with English cloth store terms).'
      : languageHint === 'en'
        ? 'The speaker is speaking Indian English.'
        : 'The speaker may speak Hindi, Hinglish (Hindi + English mix), or English.';

  try {
    const audioAi = getAiClient(true);
    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.5-transcribe',
      input: [
        {
          type: 'audio',
          data: audioBase64,
          mime_type: cleanMime,
        },
        {
          type: 'text',
          text: `Transcribe this spoken audio accurately for an Indian cloth store owner at Shree Keshri Synthetics. ${hintClause} Preserve exact numbers, rupees, metres, pieces, names, and fabric terms (e.g. Banarasi saree, Chanderi cotton, suiting, shirting, blouse piece, kurta, frock, jeans, udhar, khata, UPI, cash, profit and loss, spreadsheet). Return only the plain transcript text.`,
        },
      ],
      store: false,
    });

    const transcript = (interaction.output_text || '').trim();
    return { status: 200, body: { transcript } };
  } catch (err) {
    const mapped = getApiErrorStatus(err);
    return { status: mapped.status, body: { error: mapped.message } };
  }
}

export async function handleVoiceCommand(rawBody: unknown): Promise<ResultPayload> {
  if (!process.env.GEMINI_API_KEY) {
    return { status: 500, body: { error: 'GEMINI_API_KEY is not configured.' } };
  }

  const parsed = voiceCommandBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return { status: 400, body: { error: 'Invalid audio command payload.' } };
  }

  const { audioBase64, mimeType, languageHint, todayDate, storeContext } = parsed.data;
  const cleanMime = normalizeMimeType(mimeType);
  const refDate = todayDate || new Date().toISOString().slice(0, 10);
  const contextBlock = JSON.stringify(storeContext || {});
  const systemInstruction =
    buildAccountantSystemInstruction(refDate, languageHint) +
    ' First transcribe the audio accurately into transcript (Hindi, Hinglish, or English). If the audio is silent or unintelligible, return empty transcript and empty actions with a short polite reply asking them to repeat.';

  try {
    const ai = getAiClient(false);
    const started = Date.now();
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: systemInstruction,
      input: [
        {
          type: 'audio',
          data: audioBase64,
          mime_type: cleanMime,
        },
        {
          type: 'text',
          text: `Store Snapshot:${contextBlock}\nListen to the spoken command above, transcribe it, and return all required actions + reply.`,
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: AI_VOICE_COMMAND_RESPONSE_SCHEMA,
      },
      generation_config: {
        thinking_level: 'minimal',
      },
      store: false,
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      return { status: 502, body: { error: 'Empty response from voice AI accountant.' } };
    }

    const data = JSON.parse(rawText) as {
      transcript?: string;
      detectedLanguage: 'hi' | 'en' | 'hinglish';
      replyText: string;
      actions: RawAction[];
    };

    return {
      status: 200,
      body: {
        transcript: (data.transcript || '').trim(),
        detectedLanguage: data.detectedLanguage || 'en',
        replyText: data.replyText || 'Done.',
        actions: normalizeStructuredActions(Array.isArray(data.actions) ? data.actions : []),
        timingMs: Date.now() - started,
      },
    };
  } catch (err) {
    const mapped = getApiErrorStatus(err);
    return { status: mapped.status, body: { error: mapped.message } };
  }
}

export async function handleCommand(rawBody: unknown): Promise<ResultPayload> {
  if (!process.env.GEMINI_API_KEY) {
    return { status: 500, body: { error: 'GEMINI_API_KEY is not configured.' } };
  }

  const parsed = commandBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return { status: 400, body: { error: 'Invalid command request.' } };
  }

  const { transcript, languageHint, todayDate, storeContext } = parsed.data;
  const refDate = todayDate || new Date().toISOString().slice(0, 10);
  const systemInstruction = buildAccountantSystemInstruction(refDate, languageHint);
  const contextBlock = JSON.stringify(storeContext || {});

  try {
    const ai = getAiClient(false);
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: systemInstruction,
      input: `Store Snapshot:${contextBlock}\nCommand:"${transcript}"`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: AI_COMMAND_RESPONSE_SCHEMA,
      },
      generation_config: {
        thinking_level: 'minimal',
      },
      store: false,
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      return { status: 502, body: { error: 'Empty response from AI accountant.' } };
    }

    const data = JSON.parse(rawText) as {
      detectedLanguage: 'hi' | 'en' | 'hinglish';
      replyText: string;
      actions: RawAction[];
    };

    return {
      status: 200,
      body: {
        detectedLanguage: data.detectedLanguage || 'en',
        replyText: data.replyText || 'Done.',
        actions: normalizeStructuredActions(Array.isArray(data.actions) ? data.actions : []),
      },
    };
  } catch (err) {
    const mapped = getApiErrorStatus(err);
    return { status: mapped.status, body: { error: mapped.message } };
  }
}

export async function handleSpeak(rawBody: unknown): Promise<ResultPayload> {
  if (!process.env.GEMINI_API_KEY) {
    return { status: 500, body: { error: 'GEMINI_API_KEY is not configured.' } };
  }

  const parsed = speakBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return { status: 400, body: { error: 'Invalid TTS payload.' } };
  }

  const { text, language } = parsed.data;

  try {
    const audioAi = getAiClient(true);
    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text,
          annotations: [
            {
              type: 'speech_metadata',
              style: 'Warm, calm, trustworthy family business accountant voice',
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: language === 'hi' ? 'hi-IN' : 'en-IN',
            voice: 'Kore',
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      return { status: 502, body: { error: 'No audio returned from speech engine.' } };
    }

    return {
      status: 200,
      body: {
        audioBase64: audio.data,
        mimeType: audio.mime_type || 'audio/wav',
      },
    };
  } catch (err) {
    const mapped = getApiErrorStatus(err);
    return { status: mapped.status, body: { error: mapped.message } };
  }
}

export async function handleScanBill(rawBody: unknown): Promise<ResultPayload> {
  if (!process.env.GEMINI_API_KEY) {
    return { status: 500, body: { error: 'GEMINI_API_KEY is not configured.' } };
  }

  const parsed = scanBillBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return {
      status: 400,
      body: { error: 'Please upload a valid bill photo (JPG, PNG, WEBP, or HEIC).' },
    };
  }

  const { imageBase64, mimeType, todayDate } = parsed.data;
  const rawMime = mimeType.toLowerCase();
  const cleanMime = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
  const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z+]+;base64,/, '').trim();
  const refDate = todayDate || new Date().toISOString().slice(0, 10);

  try {
    const ai = getAiClient(false);
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are an expert Indian textile wholesale bill OCR and accounting assistant for Shree Keshri Synthetics. Carefully read handwritten or printed wholesale cloth invoices (Hindi, English, or mixed). Extract supplier name, phone, invoice number, bill date (YYYY-MM-DD), payment mode if shown (default "credit" if unpaid/udhar else "bank"), GST amount, total bill amount, and EVERY line item. Map each item to the closest category (sarees, suitings, kids_cloth, readymades, essentials, fabric_metre) and unit (pcs, metres, sets). Estimate company/mill brand when shown (e.g. Raymond, Siyaram, Surat Silk Mill, Laxmipati, Manyavar, Arvind). Set sellingPrice to a realistic retail price (~25-35% markup over costPrice) if not printed on the bill. Return strictly valid JSON matching the schema.',
      input: [
        {
          type: 'image',
          data: cleanBase64,
          mime_type: cleanMime,
        },
        {
          type: 'text',
          text: `Extract all supplier bill details and stock line items from this photo. Reference date if unreadable: ${refDate}.`,
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: BILL_SCAN_RESPONSE_SCHEMA,
      },
      generation_config: {
        thinking_level: 'low',
      },
      store: false,
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      return { status: 502, body: { error: 'Could not read bill items from this image.' } };
    }

    const data = JSON.parse(rawText) as {
      supplierName?: string;
      supplierPhone?: string;
      invoiceNo?: string;
      billDate?: string;
      totalAmount?: number;
      gstAmount?: number;
      paymentMode?: string;
      notes?: string;
      items?: Array<{
        name: string;
        company?: string;
        category?: string;
        subType?: string;
        quantity?: number;
        unit?: string;
        costPrice?: number;
        sellingPrice?: number;
        gstRate?: number;
        shelfLocation?: string;
      }>;
    };

    const safeItems = (Array.isArray(data.items) ? data.items : [])
      .filter((it) => it && typeof it.name === 'string' && it.name.trim().length > 0)
      .map((it) => {
        const qty = typeof it.quantity === 'number' && it.quantity > 0 ? it.quantity : 1;
        const cost = typeof it.costPrice === 'number' && it.costPrice >= 0 ? it.costPrice : 0;
        const sell =
          typeof it.sellingPrice === 'number' && it.sellingPrice > 0
            ? it.sellingPrice
            : Math.round(cost * 1.3);
        return {
          name: it.name.trim(),
          company: it.company?.trim() || '',
          category:
            it.category &&
            ['sarees', 'suitings', 'kids_cloth', 'readymades', 'essentials', 'fabric_metre'].includes(
              it.category
            )
              ? it.category
              : 'sarees',
          subType: it.subType?.trim() || 'Wholesale',
          quantity: qty,
          unit: it.unit && ['pcs', 'metres', 'sets'].includes(it.unit) ? it.unit : 'pcs',
          costPrice: cost,
          sellingPrice: sell,
          gstRate: typeof it.gstRate === 'number' && it.gstRate >= 0 ? it.gstRate : 5,
          shelfLocation: it.shelfLocation?.trim() || 'New Arrival Rack',
        };
      });

    const computedTotal = safeItems.reduce((sum, it) => sum + it.quantity * it.costPrice, 0);

    return {
      status: 200,
      body: {
        supplierName: data.supplierName?.trim() || 'Wholesale Supplier',
        supplierPhone: data.supplierPhone?.trim() || '',
        invoiceNo: data.invoiceNo?.trim() || `BILL-${Math.floor(1000 + Math.random() * 9000)}`,
        billDate:
          data.billDate && /^\d{4}-\d{2}-\d{2}$/.test(data.billDate) ? data.billDate : refDate,
        totalAmount:
          typeof data.totalAmount === 'number' && data.totalAmount > 0
            ? data.totalAmount
            : computedTotal,
        gstAmount: typeof data.gstAmount === 'number' && data.gstAmount >= 0 ? data.gstAmount : 0,
        paymentMode:
          data.paymentMode &&
          ['cash', 'upi', 'bank', 'card', 'credit'].includes(data.paymentMode)
            ? data.paymentMode
            : 'credit',
        notes: data.notes?.trim() || '',
        items: safeItems,
      },
    };
  } catch (err) {
    const mapped = getApiErrorStatus(err);
    return { status: mapped.status, body: { error: mapped.message } };
  }
}

// Lightweight Node/Vercel request/response helpers (no @vercel/node dependency required)
export interface ServerlessReq {
  method?: string;
  body?: unknown;
  on?: (event: string, listener: (...args: unknown[]) => void) => void;
}

export interface ServerlessRes {
  statusCode: number;
  setHeader: (name: string, value: string) => void;
  end: (chunk?: string) => void;
}

export function sendResult(res: ServerlessRes, result: ResultPayload): void {
  res.statusCode = result.status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(result.body));
}

export async function readBodySafe(req: ServerlessReq): Promise<unknown> {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string') {
      try {
        return JSON.parse(req.body);
      } catch {
        return null;
      }
    }
    return req.body;
  }

  if (typeof req.on !== 'function') return null;

  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    const maxBytes = 10 * 1024 * 1024;
    let settled = false;

    const finish = (value: unknown) => {
      if (!settled) {
        settled = true;
        resolve(value);
      }
    };

    req.on?.('data', (chunk: unknown) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk));
      totalBytes += buf.length;
      if (totalBytes > maxBytes) {
        finish(null);
        return;
      }
      chunks.push(buf);
    });

    req.on?.('end', () => {
      if (chunks.length === 0) return finish({});
      try {
        finish(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        finish(null);
      }
    });

    req.on?.('error', () => finish(null));
  });
}

export function createPostHandler(
  fn: (rawBody: unknown) => Promise<ResultPayload>
): (req: ServerlessReq, res: ServerlessRes) => Promise<void> {
  return async (req: ServerlessReq, res: ServerlessRes) => {
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      sendResult(res, { status: 405, body: { error: 'Method not allowed.' } });
      return;
    }

    const body = await readBodySafe(req);
    if (body === null) {
      sendResult(res, { status: 400, body: { error: 'Invalid or oversized JSON body.' } });
      return;
    }

    const result = await fn(body);
    sendResult(res, result);
  };
}
