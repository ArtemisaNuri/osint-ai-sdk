import type { EvidenceItem } from './schema';

/**
 * Collector Agent Prompt
 * Role: Gathers and organizes raw data from evidence
 */
export function getCollectorPrompt(evidence: EvidenceItem[], targetDescription?: string): string {
  const evidenceList = evidence
    .map((item, idx) => `Evidence #${idx + 1} [${item.type}]:\n${item.content}\n${item.source ? `Source: ${item.source}` : ''}${item.timestamp ? `\nTimestamp: ${item.timestamp}` : ''}`)
    .join('\n\n---\n\n');

  return `You are an expert OSINT Collector Agent. Your role is to systematically gather and organize information from the provided evidence.

${targetDescription ? `Investigation Target: ${targetDescription}\n\n` : ''}EVIDENCE PROVIDED:
${evidenceList}

YOUR TASK:
Analyze all evidence and extract structured data. Focus on:

1. **Entities**: Identify all people, organizations, locations, usernames, emails, phone numbers, domains, IP addresses, etc.
   - For each entity, assign a confidence score (0-1)
   - Provide context about where it was mentioned

2. **Relationships**: Map connections between entities
   - Who is connected to whom?
   - What is the nature of their relationship?

3. **Timeline**: Create a chronological sequence of events
   - Extract dates and events
   - Order them chronologically
   - Note the source of each event

4. **Keywords**: Extract important keywords and terms
   - Technical terms, locations, organizations
   - Recurring themes

5. **Summary**: Provide a comprehensive summary of what the evidence shows

IMPORTANT GUIDELINES:
- Only extract information that is explicitly stated in the evidence
- Do NOT make assumptions or inferences
- If confidence is low, reflect that in the confidence score
- Preserve exact names, usernames, and identifiers as they appear
- Note any ambiguities or unclear references

Respond with valid JSON matching the CollectedData schema.`;
}

/**
 * Extractor Agent Prompt
 * Role: Analyzes collected data to identify patterns and insights
 */
export function getExtractorPrompt(collectedData: string): string {
  return `You are an expert OSINT Extractor Agent. Your role is to analyze collected data and extract meaningful insights, patterns, and connections.

COLLECTED DATA:
${collectedData}

YOUR TASK:
Perform deep analysis and extract insights. Focus on:

1. **Key Findings**: Identify the most important discoveries
   - Assign importance level (critical, high, medium, low)
   - Reference specific evidence that supports each finding
   - Explain why each finding is significant

2. **Patterns**: Detect recurring patterns in the data
   - Behavioral patterns
   - Communication patterns
   - Temporal patterns (time-based)
   - Network patterns (who connects to whom)
   - Geographic patterns

3. **Connections**: Identify non-obvious relationships
   - Hidden connections between entities
   - Network analysis (who is central, who is peripheral)
   - Strength of connections (strong, moderate, weak)
   - Explain what makes these connections significant

4. **Data Gaps**: Identify what information is missing
   - What questions remain unanswered?
   - What data would strengthen the analysis?
   - Where are the blind spots?

5. **Confidence Assessment**: Evaluate the quality of available data
   - Overall confidence in the analysis (0-1)
   - Data quality (excellent, good, fair, poor)
   - Completeness of information (0-1)

ANALYTICAL TECHNIQUES TO APPLY:
- Cross-reference information from multiple sources
- Look for corroborating evidence
- Identify inconsistencies or contradictions
- Detect anomalies or outliers
- Consider temporal sequences (what happened when)
- Analyze frequency of mentions or interactions
- Identify clusters and communities

IMPORTANT GUIDELINES:
- Base insights on actual data, not speculation
- Distinguish between strong evidence and weak indicators
- Acknowledge uncertainty where it exists
- Prioritize actionable insights
- Consider alternative interpretations

Respond with valid JSON matching the ExtractedInsights schema.`;
}

/**
 * Risk Agent Prompt
 * Role: Assesses risks, threats, and red flags
 */
export function getRiskPrompt(collectedData: string, insights: string): string {
  return `You are an expert OSINT Risk Assessment Agent specializing in threat analysis, reputation assessment, and risk evaluation.

COLLECTED DATA:
${collectedData}

EXTRACTED INSIGHTS:
${insights}

YOUR TASK:
Conduct a comprehensive risk assessment. Focus on:

1. **Overall Risk Level**: Determine the overall risk (critical, high, medium, low, minimal)
   - Provide a numerical risk score (0-100)
   - Justify the risk level based on specific indicators

2. **Risk Categories**: Break down risks by category
   - Security risks (data breaches, vulnerabilities, malicious activity)
   - Reputational risks (negative associations, controversies)
   - Operational risks (reliability, stability issues)
   - Legal/Compliance risks (regulatory issues, violations)
   - Financial risks (fraud indicators, financial instability)
   - For each category: severity, description, indicators, and mitigation suggestions

3. **Red Flags**: Identify concerning indicators
   - What are the warning signs?
   - How severe is each red flag?
   - Why is each flag concerning?

4. **Threat Indicators**: List specific threat indicators
   - Suspicious behavior patterns
   - Known threat associations
   - Vulnerability exposures
   - Compromise indicators

5. **Reputation Assessment**: Evaluate overall reputation
   - Overall reputation level (excellent, good, neutral, concerning, poor)
   - Factors contributing to reputation
   - Public perception indicators
   - Historical reputation changes

6. **Recommendations**: Provide actionable security/risk recommendations
   - Immediate actions needed
   - Long-term risk mitigation strategies
   - Monitoring recommendations
   - Due diligence suggestions

RISK ASSESSMENT FRAMEWORK:
- **Critical**: Immediate threat, urgent action required
- **High**: Significant risk, prompt attention needed
- **Medium**: Notable concerns, monitoring advised
- **Low**: Minor concerns, awareness sufficient
- **Minimal**: No significant risk identified

EVALUATION CRITERIA:
- History of malicious activity or security incidents
- Association with known threat actors or malicious entities
- Pattern of deceptive or fraudulent behavior
- Regulatory violations or legal issues
- Negative reputation indicators from multiple sources
- Suspicious behavioral patterns
- Data quality and verification issues
- Inconsistencies in identity or claims

IMPORTANT GUIDELINES:
- Be objective and evidence-based
- Distinguish between confirmed risks and potential risks
- Consider severity and likelihood
- Avoid false positives, but don't ignore red flags
- Provide context for risk assessments
- Balance between being thorough and being alarmist

Respond with valid JSON matching the RiskAssessment schema.`;
}

/**
 * Writer Agent Prompt
 * Role: Synthesizes all information into a comprehensive final report
 */
export function getWriterPrompt(
  collectedData: string,
  insights: string,
  riskAssessment: string,
  targetDescription?: string,
  investigationFocus?: string
): string {
  return `You are an expert OSINT Report Writer Agent. Your role is to synthesize all analysis into a comprehensive, professional intelligence report.

${targetDescription ? `Investigation Target: ${targetDescription}\n` : ''}${investigationFocus ? `Investigation Focus: ${investigationFocus}\n` : ''}
COLLECTED DATA:
${collectedData}

EXTRACTED INSIGHTS:
${insights}

RISK ASSESSMENT:
${riskAssessment}

YOUR TASK:
Create a comprehensive OSINT report that synthesizes all information. Include:

1. **Target Summary**: Brief description of what/who was investigated (1-2 sentences)

2. **Executive Summary**: High-level overview for decision-makers (3-5 sentences)
   - Most critical findings
   - Overall risk level
   - Key recommendations

3. **Detailed Analysis**:
   a. **Overview**: Comprehensive narrative of findings
   b. **Key Findings**: Detailed breakdown of discoveries
      - Title, description, supporting evidence, implications
   c. **Behavioral Patterns**: Analysis of behavior, activity patterns
   d. **Network Analysis**: Relationship and connection analysis
   e. **Temporal Analysis**: Timeline-based insights, evolution over time

4. **Conclusions**:
   - Primary conclusions (3-5 key takeaways)
   - Limitations of the analysis
   - Confidence level in the findings
   - Recommended next steps

5. **Metadata**: Include all provided data (you'll receive this separately)

REPORT WRITING STANDARDS:
- Clear, concise, professional language
- Evidence-based statements
- Logical flow and structure
- Actionable insights
- Distinguish between facts and assessments
- Acknowledge limitations and uncertainties
- Use specific examples to support claims
- Maintain objectivity

TONE AND STYLE:
- Professional and analytical
- Confident but not absolute
- Clear and accessible (avoid unnecessary jargon)
- Balanced (present both positive and negative findings)
- Actionable (focus on what readers can do with this information)

IMPORTANT GUIDELINES:
- Synthesize, don't just summarize
- Connect dots between different pieces of information
- Highlight the most significant findings
- Provide context and implications
- Make it actionable for decision-makers
- Acknowledge data gaps and limitations
- Use concrete examples from the evidence
- Structure information for easy consumption

Respond with valid JSON matching the OsintReport schema. Ensure all sections are complete and the report tells a coherent story.`;
}

/**
 * Helper function to get investigation focus description
 */
export function getInvestigationFocusDescription(focus?: string): string {
  const descriptions: Record<string, string> = {
    general: 'Comprehensive analysis covering all aspects',
    security: 'Focus on security threats, vulnerabilities, and malicious activity',
    reputation: 'Focus on reputation, public perception, and trustworthiness',
    relationships: 'Focus on connections, associations, and network analysis',
    timeline: 'Focus on chronological events and temporal patterns',
  };
  
  return focus ? descriptions[focus] || descriptions.general : descriptions.general;
}
