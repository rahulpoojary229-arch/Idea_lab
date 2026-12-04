/**
 * Frontend-only study assistant response generator for Mint Cat Studio.
 * Analyzes the student's question text and any attached photo or screen capture
 * without calling any external backend or API.
 */
export function generateTutorReply({ text, attachments = [] }) {
  const query = (text || '').trim().toLowerCase();
  const hasCameraPhoto = attachments.some((a) => a.source === 'camera');
  const hasUploadPhoto = attachments.some((a) => a.source === 'upload');
  const hasScreenSnap = attachments.some((a) => a.source === 'screen');

  const attachmentContext = [];
  if (hasCameraPhoto) {
    attachmentContext.push('the photo you captured with your camera');
  }
  if (hasUploadPhoto) {
    attachmentContext.push('the image you uploaded');
  }
  if (hasScreenSnap) {
    attachmentContext.push('your shared screen snapshot');
  }

  const contextLead =
    attachmentContext.length > 0
      ? `I've attached ${attachmentContext.join(' and ')} to your doubt! `
      : '';

  if (
    query.includes('math') ||
    query.includes('equation') ||
    query.includes('solve') ||
    query.includes('calculus') ||
    query.includes('algebra')
  ) {
    return `${contextLead}Let's break this math problem down step by step:\n1. Identify what is given and what variable you need to solve for.\n2. Isolate the target term carefully, applying the same operation to both sides.\n3. Substitute your answer back into the original equation to verify.\n\nTell me the exact equation or step where you got stuck and we'll walk through it together!`;
  }

  if (
    query.includes('code') ||
    query.includes('error') ||
    query.includes('bug') ||
    query.includes('react') ||
    query.includes('javascript') ||
    query.includes('python')
  ) {
    return `${contextLead}Here is a quick debugging checklist for your code doubt:\n• Check the exact line number in the console stack trace.\n• Verify variable names, imports, and data types before that line.\n• Log the intermediate value right before the failing expression.\n\nPaste the snippet or describe the expected vs. actual output and I'll help pinpoint it.`;
  }

  if (
    query.includes('physics') ||
    query.includes('chemistry') ||
    query.includes('science') ||
    query.includes('diagram')
  ) {
    return `${contextLead}For science and diagram doubts, try this structured approach:\n1. List all known quantities with their SI units.\n2. Sketch or trace the direction of forces, flow, or reactions.\n3. Pick the governing formula connecting knowns to the unknown.\n\nWhich specific concept or label in the diagram would you like explained?`;
  }

  if (attachments.length > 0 && !query) {
    return `${contextLead}Got it! Your visual is ready in the chat. Type your specific question below (for example: "Explain step 2", "Check if my answer is right", or "Summarize this concept") so I can help you focus on the exact part you need.`;
  }

  if (attachments.length > 0) {
    return `${contextLead}Thanks for sharing that along with "${text.trim()}"!\n\nHere's how we can tackle it:\n• Focus on the key highlighted section or main prompt in the visual.\n• Break the problem into smaller definitions or steps.\n• Write down your current attempt in the Journal so you can revisit it later.\n\nWhat part of this topic feels trickiest right now?`;
  }

  return `Great question! Here's a quick way to work through "${text.trim()}":\n1. State the core concept in one simple sentence.\n2. Work through one small example from start to finish.\n3. If it's from a textbook or slide, tap the Camera button to snap a photo or use Screen Share so we can look at it together.`;
}
