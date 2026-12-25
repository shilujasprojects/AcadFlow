function buildPrompt(type, context = {}) {
  const topic = context.topic || context.projectTitle || '';
  const department = context.department || 'General Academic';
  const targetSection = context.targetSection || 'Report Body';
  const lengthPref = context.length || 'brief';
  const wordGuide =
    lengthPref === 'concise'
      ? '80-110 words'
      : lengthPref === 'detailed'
      ? '220-300 words'
      : '130-180 words';

  let prompt =
    'You are an expert academic report writer. Write in formal, objective, third-person academic prose suitable for a university project or seminar report. Output only the requested report text with no conversational preamble or markdown code fences.\n';

  if (topic) prompt += `Topic / Title: ${topic}\n`;
  if (department) prompt += `Discipline / Department: ${department}\n`;
  if (targetSection && type === 'topicBrief') prompt += `Target Report Section: ${targetSection}\n`;
  if (context.problemStatement) prompt += `Problem Context: ${context.problemStatement}\n`;
  if (context.text) prompt += `Reference Notes / Input Text:\n${context.text}\n`;

  const tasks = {
    topicBrief: `Provide a clear, well-structured brief explanation (${wordGuide}) of the given topic for the "${targetSection}" section of an academic report. Cover what the topic is, its technical significance/purpose, and key concepts or applications relevant to ${department}.`,
    abstract:
      'Write a formal 150-word academic abstract summarizing the background, problem addressed, methodology, and expected outcomes.',
    problemStatement:
      'Write a clear, formal problem statement (100-130 words) describing the technical gap, limitations of existing methods, and need for this study.',
    objectives:
      'Generate a numbered list of 5 concise, measurable academic project objectives aligned with the topic.',
    methodology:
      'Describe the academic methodology in 5 structured phases with a brief technical explanation for each phase.',
    literatureGap:
      'Write a formal literature survey summary and research gap paragraph (140-180 words) highlighting key trends, limitations in prior work, and the motivation for the proposed study.',
    resultsDiscussion:
      'Write a formal "Results and Discussion" interpretation paragraph (130-170 words) based on the provided topic/notes, maintaining objective academic tone.',
    grammar:
      'Fix grammatical errors, improve academic vocabulary and third-person tone, and preserve the original technical meaning. Return only the revised text.',
    expand:
      'Expand the input text with deeper technical explanation and formal academic clarity while staying concise and coherent.',
    summarize:
      'Summarize the input text into a crisp 2-3 sentence academic summary.',
  };

  return prompt + (tasks[type] || `Write a brief academic report explanation (${wordGuide}) for: ${type}.`);
}

function buildFallbackSuggestion(type, context = {}) {
  const topic = context.topic || context.projectTitle || 'the selected academic topic';
  const dept = context.department || 'the discipline';
  const section = context.targetSection || 'Report Body';

  const fallbacks = {
    topicBrief: `${topic} represents an important area of study within ${dept}. In the context of ${section}, this topic addresses practical and theoretical challenges by applying systematic analytical and experimental methods. Understanding its core principles, governing parameters, and real-world constraints enables improved performance, reliability, and efficiency compared to conventional approaches. Further investigation in subsequent sections examines the underlying methodology, material or system characteristics, and measurable outcomes associated with ${topic}.`,
    abstract: `This report presents an academic study on ${topic} within ${dept}. The work examines the foundational principles, existing limitations, and systematic methodology required to evaluate performance and practical feasibility. Findings highlight measurable improvements and provide a structured basis for future development.`,
    problemStatement: `Despite ongoing advancements in ${dept}, existing approaches related to ${topic} face limitations in efficiency, scalability, and standardized validation. This study addresses these gaps through a structured investigation and evaluation framework.`,
    objectives: `1. Investigate the fundamental principles and background of ${topic}\n2. Review existing literature and identify key technical gaps\n3. Formulate a systematic methodology or experimental framework\n4. Analyze performance and validate outcomes against standard benchmarks\n5. Summarize findings and outline future scope`,
    methodology: `1. Problem Identification & Scope Definition — establishing study boundaries for ${topic}\n2. Literature Review — analyzing prior studies and standard specifications\n3. Design / Material Preparation — selecting parameters, tools, or specimens\n4. Experimental / Analytical Evaluation — executing structured tests or simulations\n5. Result Interpretation & Conclusion — validating findings against objectives`,
    literatureGap: `Prior studies on ${topic} have established baseline concepts and feasibility; however, limited work addresses integrated evaluation under practical constraints in ${dept}. Bridging this gap motivates the present study.`,
    resultsDiscussion: `The observed outcomes for ${topic} indicate consistent behavior across the evaluated parameters. Comparative analysis confirms that controlled parameter selection improves overall reliability and performance.`,
    grammar: context.text ? context.text.replace(/\bi\b/g, 'I').replace(/\s+/g, ' ').trim() : '',
    expand: context.text
      ? `${context.text}\n\nAdditionally, incorporating systematic validation and standard academic protocols ensures consistent reproducibility across the study.`
      : '',
    summarize: context.text ? `${context.text.split('.').slice(0, 2).join('.').trim()}.` : '',
  };

  return fallbacks[type] || fallbacks.topicBrief;
}

export async function generateAISuggestion(type = 'topicBrief', context = {}) {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  let fallbackReason = '';

  if (apiKey) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 25000);

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body: JSON.stringify({
            contents: [{ parts: [{ text: buildPrompt(type, context) }] }],
            generationConfig: {
              temperature: 0.4,
              maxOutputTokens: 800,
            },
          }),
          signal: controller.signal,
        }
      );
      clearTimeout(timer);

      const data = await response.json();

      if (!response.ok) {
        fallbackReason = data.error?.message || `Gemini HTTP ${response.status}`;
        console.warn(`Gemini API error ${response.status}:`, fallbackReason);
      } else {
        const generatedText = data.candidates?.[0]?.content?.parts
          ?.map((p) => p.text || '')
          .join('')
          .trim();
        if (generatedText) {
          return {
            suggestion: generatedText,
            source: 'gemini',
            model,
          };
        }
        fallbackReason = 'Gemini returned an empty response.';
      }
    } catch (err) {
      fallbackReason = err.message || 'Network/timeout calling Gemini API';
      console.warn('Gemini API call failed, falling back:', fallbackReason);
    }
  } else {
    fallbackReason = 'GEMINI_API_KEY is not configured in server/.env';
  }

  return {
    suggestion: buildFallbackSuggestion(type, context),
    source: 'fallback',
    model,
    fallbackReason,
  };
}
