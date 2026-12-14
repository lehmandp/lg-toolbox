export const interviewQuestions = [
  {
    "id": "business",
    "section": "About your business",
    "prompt": "Tell me about yourself, your experience and your mortgage business."
  },
  {
    "id": "specialty",
    "section": "About your business",
    "prompt": "What markets, loan products or types of borrowers do you specialize in?"
  },
  {
    "id": "ideal-client",
    "section": "About your business",
    "prompt": "Who is your ideal client?"
  },
  {
    "id": "difference",
    "section": "About your business",
    "prompt": "What makes you different from other loan officers?"
  },
  {
    "id": "team",
    "section": "About your business",
    "prompt": "Tell me about your team and how responsibilities are divided."
  },
  {
    "id": "goals",
    "section": "Vision and objectives",
    "prompt": "What are your short-term and long-term business goals?"
  },
  {
    "id": "success",
    "section": "Vision and objectives",
    "prompt": "What does a successful year look like to you, financially and professionally?"
  },
  {
    "id": "sources",
    "section": "Vision and objectives",
    "prompt": "Where does your business come from today, and where would you like it to come from in the future?"
  },
  {
    "id": "challenges",
    "section": "Vision and objectives",
    "prompt": "What are your biggest business challenges right now?"
  },
  {
    "id": "follow-through",
    "section": "Vision and objectives",
    "prompt": "What activities do you know you should be doing but struggle to follow through on?"
  },
  {
    "id": "realtors",
    "section": "Operating philosophy",
    "prompt": "Describe your approach to developing and maintaining Realtor relationships."
  },
  {
    "id": "service",
    "section": "Operating philosophy",
    "prompt": "How do you approach client service and communication throughout the loan process?"
  },
  {
    "id": "past-clients",
    "section": "Operating philosophy",
    "prompt": "What is your philosophy regarding past clients and referral generation?"
  },
  {
    "id": "week",
    "section": "Operating philosophy",
    "prompt": "Describe your ideal workweek and how you prefer to organize your time."
  },
  {
    "id": "priority",
    "section": "Operating philosophy",
    "prompt": "How do you decide which projects, opportunities and activities deserve your attention?"
  },
  {
    "id": "communication",
    "section": "Working with your AI",
    "prompt": "How would you like me to communicate with you? Direct, analytical, conversational, detailed or something else?"
  },
  {
    "id": "accountability",
    "section": "Working with your AI",
    "prompt": "How would you like me to hold you accountable when you aren't meeting your goals?"
  },
  {
    "id": "cadence",
    "section": "Working with your AI",
    "prompt": "How frequently would you like to review your priorities, progress and performance?"
  },
  {
    "id": "delegation",
    "section": "Working with your AI",
    "prompt": "What responsibilities would you eventually like me to take off your plate?"
  },
  {
    "id": "other",
    "section": "Working with your AI",
    "prompt": "Is there anything else about your business, personality, values or ambitions that would help me become a better Chief of Staff?"
  }
] as const
export type InterviewAnswers=Record<string,string>
export function cleanAnswers(v:unknown):InterviewAnswers|null{
 if(!v||typeof v!=='object'||Array.isArray(v))return null
 const out:InterviewAnswers={}
 const keys=new Set<string>(interviewQuestions.map(q=>q.id))
 for(const [k,a] of Object.entries(v)){if(!keys.has(k)||typeof a!=='string'||a.length>1500)return null;out[k]=a.trim()}
 return out
}
export function interviewMarkdown(answers:InterviewAnswers){
 return '# My Operating Profile\n\n'+interviewQuestions.filter(q=>answers[q.id]?.trim()).map(q=>'## '+q.prompt+'\n\n'+answers[q.id].trim()).join('\n\n')
}
