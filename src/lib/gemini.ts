import { extractBase64Parts } from "./image";
import { makeId } from "./format";
import type { GoalType, MealFoodItem, PhysiqueAnalysisResult } from "./types";

export interface MealAiAnalysisOutput {
  title: string;
  items: MealFoodItem[];
  processingLevel: "whole" | "mixed" | "processed";
  addedOilOrSauceHint: boolean;
  notes: string;
}

function parseJsonFromGemini(rawText: string): unknown {
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  return JSON.parse(cleaned);
}

async function callGemini(params: {
  apiKey: string;
  model: string;
  parts: Array<{ text: string } | { inline_data: { mime_type: string; data: string } }>;
}): Promise<string> {
  const { apiKey, model, parts } = params;
  if (!apiKey.trim()) {
    throw new Error("Bạn chưa nhập Gemini API Key trong mục Cài đặt.");
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model || "gemini-2.5-flash"
  )}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts }],
      generationConfig: {
        temperature: 0.25,
        responseMimeType: "application/json",
      },
    }),
  });

  if (!res.ok) {
    let message = `Lỗi Gemini API (${res.status})`;
    try {
      const errBody = await res.json();
      if (errBody?.error?.message) message = errBody.error.message;
    } catch {
      // ignore json parse error
    }
    throw new Error(message);
  }

  const data = await res.json();
  const text: string | undefined = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error("Gemini không trả về nội dung phân tích. Vui lòng thử ảnh rõ hơn.");
  }
  return text;
}

export async function testGeminiConnection(apiKey: string, model: string): Promise<string> {
  const text = await callGemini({
    apiKey,
    model,
    parts: [
      {
        text: 'Trả về JSON duy nhất: {"status":"ok","message":"Kết nối Gemini thành công"}',
      },
    ],
  });
  const parsed = parseJsonFromGemini(text) as { message?: string };
  return parsed?.message ?? "Kết nối Gemini thành công!";
}

export async function analyzeMealPhotoWithGemini(params: {
  apiKey: string;
  model: string;
  photoDataUrl: string;
  hintText?: string;
}): Promise<MealAiAnalysisOutput> {
  const { apiKey, model, photoDataUrl, hintText } = params;
  const { mimeType, data } = extractBase64Parts(photoDataUrl);

  const prompt = `Bạn là chuyên gia dinh dưỡng Việt Nam. Hãy phân tích ảnh bữa ăn này và ước tính từng món ăn bằng tiếng Việt.
${hintText ? `Ghi chú thêm của người dùng: "${hintText}".` : ""}

QUY TẮC:
- Chỉ trả về JSON đúng cấu trúc sau, không thêm text ngoài JSON.
- Ước tính thực tế, không phóng đại hay giảm quá mức; nhớ cộng ước lượng dầu ăn/nước sốt nếu thấy bóng dầu.
- Các số calories, proteinG, carbsG, fatG, fiberG phải là số dương hợp lý (>= 0).

{
  "title": "Tên ngắn gọn bữa ăn (vd: Cơm ức gà nướng & bông cải)",
  "processingLevel": "whole | mixed | processed",
  "addedOilOrSauceHint": true,
  "notes": "Ghi chú ngắn 1-2 câu về sai số khẩu phần/dầu sốt để người dùng kiểm tra lại",
  "items": [
    {
      "name": "Tên món ăn",
      "amount": "150g hoặc 1 chén",
      "grams": 150,
      "calories": 240,
      "proteinG": 32,
      "carbsG": 0,
      "fatG": 5,
      "fiberG": 0
    }
  ]
}`;

  const text = await callGemini({
    apiKey,
    model,
    parts: [
      { text: prompt },
      { inline_data: { mime_type: mimeType, data } },
    ],
  });

  const parsed = parseJsonFromGemini(text) as {
    title?: string;
    processingLevel?: "whole" | "mixed" | "processed";
    addedOilOrSauceHint?: boolean;
    notes?: string;
    items?: Array<Partial<MealFoodItem>>;
  };

  const items: MealFoodItem[] = (parsed.items ?? []).map((it) => ({
    id: makeId("food"),
    name: String(it.name || "Món ăn"),
    amount: String(it.amount || "1 phần"),
    grams: typeof it.grams === "number" ? Math.round(it.grams) : undefined,
    calories: Math.max(0, Math.round(Number(it.calories) || 0)),
    proteinG: Math.max(0, Math.round((Number(it.proteinG) || 0) * 10) / 10),
    carbsG: Math.max(0, Math.round((Number(it.carbsG) || 0) * 10) / 10),
    fatG: Math.max(0, Math.round((Number(it.fatG) || 0) * 10) / 10),
    fiberG: Math.max(0, Math.round((Number(it.fiberG) || 0) * 10) / 10),
  }));

  if (items.length === 0) {
    throw new Error("Không nhận diện được món ăn rõ ràng. Hãy thử chụp gần và đủ sáng hơn.");
  }

  return {
    title: String(parsed.title || items[0].name),
    items,
    processingLevel:
      parsed.processingLevel === "whole" ||
      parsed.processingLevel === "mixed" ||
      parsed.processingLevel === "processed"
        ? parsed.processingLevel
        : "mixed",
    addedOilOrSauceHint: Boolean(parsed.addedOilOrSauceHint),
    notes: String(
      parsed.notes || "Hãy kiểm tra lại khối lượng (gram) và dầu mỡ/sốt ẩn trước khi lưu."
    ),
  };
}

export async function analyzePhysiqueWithGemini(params: {
  apiKey: string;
  model: string;
  frontPhotoDataUrl?: string;
  sidePhotoDataUrl?: string;
  backPhotoDataUrl?: string;
  weightKg?: number;
  bodyFatPct?: number;
  goalType?: GoalType;
  heightCm?: number;
  gender?: string;
}): Promise<PhysiqueAnalysisResult> {
  const {
    apiKey,
    model,
    frontPhotoDataUrl,
    sidePhotoDataUrl,
    backPhotoDataUrl,
    weightKg,
    bodyFatPct,
    goalType,
    heightCm,
    gender,
  } = params;

  const photoParts: Array<
    { text: string } | { inline_data: { mime_type: string; data: string } }
  > = [];

  if (frontPhotoDataUrl) {
    photoParts.push({ text: "Ảnh mặt phẳng 1: Trước (Front)" });
    const p = extractBase64Parts(frontPhotoDataUrl);
    photoParts.push({ inline_data: { mime_type: p.mimeType, data: p.data } });
  }
  if (sidePhotoDataUrl) {
    photoParts.push({ text: "Ảnh mặt phẳng 2: Nghiêng (Side)" });
    const p = extractBase64Parts(sidePhotoDataUrl);
    photoParts.push({ inline_data: { mime_type: p.mimeType, data: p.data } });
  }
  if (backPhotoDataUrl) {
    photoParts.push({ text: "Ảnh mặt phẳng 3: Sau (Back)" });
    const p = extractBase64Parts(backPhotoDataUrl);
    photoParts.push({ inline_data: { mime_type: p.mimeType, data: p.data } });
  }

  if (photoParts.length === 0) {
    throw new Error("Vui lòng chọn ít nhất 1 ảnh cơ thể (khuyến nghị đủ 3 mặt phẳng).");
  }

  const prompt = `Bạn là huấn luyện viên thể hình & chuyên gia dinh dưỡng chuyên nghiệp, tư vấn lịch sự, khách quan, không chẩn đoán y khoa.
Thông tin thêm của người dùng:
- Giới tính: ${gender === "female" ? "Nữ" : "Nam"}
- Chiều cao: ${heightCm ?? "Chưa rõ"} cm
- Cân nặng hiện tại: ${weightKg ?? "Chưa rõ"} kg
- Body Fat đã đo (nếu có): ${bodyFatPct ?? "Chưa rõ"}%
- Mục tiêu hiện tại: ${goalType ?? "recomp"}

Hãy phân tích hình thể dựa trên các mặt phẳng ảnh được cung cấp (Trước / Nghiêng / Sau) và đề xuất hướng tập luyện phù hợp nhất bằng tiếng Việt.
Chỉ trả về JSON đúng cấu trúc sau:

{
  "summary": "Nhận định tổng quan khách quan 2-3 câu về tỷ lệ cơ thể và khối lượng cơ/mỡ hiện tại",
  "estimatedBfRange": "Ví dụ: 18%–22% (ước tính trực quan tham khảo)",
  "postureNotes": ["Ghi chú tư thế vai/lưng/cổ/chậu từ góc nghiêng & sau"],
  "strengths": ["Điểm mạnh về tỷ lệ hoặc nhóm cơ nhìn thấy rõ"],
  "focusAreas": ["Nhóm cơ / vùng cần ưu tiên cải thiện"],
  "recommendedSplit": "Tên lịch tập đề xuất (vd: Upper / Lower 4 buổi/tuần)",
  "weeklyPlan": [
    {
      "day": "Buổi 1 - Upper A",
      "focus": "Ngực, Lưng trên, Vai",
      "keyExercises": ["Incline Dumbbell Press", "Seated Cable Row", "Lateral Raise"]
    }
  ],
  "nutritionAdvice": "Gợi ý dinh dưỡng ngắn gọn đồng bộ với hình thể và mục tiêu",
  "confidenceNote": "Lưu ý về ánh sáng/góc chụp và miễn trừ y khoa ngắn gọn"
}`;

  const text = await callGemini({
    apiKey,
    model,
    parts: [{ text: prompt }, ...photoParts],
  });

  const parsed = parseJsonFromGemini(text) as Partial<PhysiqueAnalysisResult>;

  return {
    summary: String(parsed.summary || "Đã hoàn tất phân tích hình thể."),
    estimatedBfRange: String(parsed.estimatedBfRange || "Chưa đủ dữ liệu ánh sáng để ước tính"),
    postureNotes: Array.isArray(parsed.postureNotes) ? parsed.postureNotes.map(String) : [],
    strengths: Array.isArray(parsed.strengths) ? parsed.strengths.map(String) : [],
    focusAreas: Array.isArray(parsed.focusAreas) ? parsed.focusAreas.map(String) : [],
    recommendedSplit: String(parsed.recommendedSplit || "Full Body 3 buổi/tuần"),
    weeklyPlan: Array.isArray(parsed.weeklyPlan)
      ? parsed.weeklyPlan.map((d) => ({
          day: String(d.day || "Buổi tập"),
          focus: String(d.focus || ""),
          keyExercises: Array.isArray(d.keyExercises) ? d.keyExercises.map(String) : [],
        }))
      : [],
    nutritionAdvice: String(parsed.nutritionAdvice || ""),
    confidenceNote: String(
      parsed.confidenceNote ||
        "Kết quả chỉ mang tính tham khảo thể hình, không thay thế đánh giá y khoa."
    ),
  };
}
