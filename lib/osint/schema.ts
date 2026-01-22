import { z } from 'zod';

// Evidence item schema
export const evidenceItemSchema = z.object({
  type: z.enum(['text', 'url', 'social_media', 'document', 'image', 'other']),
  content: z.string(),
  source: z.string().optional(),
  timestamp: z.string().optional(),
  metadata: z.record(z.string(), z.any()).optional(),
});

export type EvidenceItem = z.infer<typeof evidenceItemSchema>;

// Collected data schema (from Collector agent)
export const collectedDataSchema = z.object({
  entities: z.array(z.object({
    name: z.string(),
    type: z.enum([
      'person', 'organization', 'location', 'email', 'phone', 'username', 'domain', 'ip_address', 'other'
    ]),
    confidence: z.number().min(0).max(1),
    context: z.string().catch(''), // ✅
  })),
  relationships: z.array(z.object({
    from: z.string(),
    to: z.string(),
    type: z.string(),
    description: z.string().catch(''), // ✅
  })),
  timeline: z.array(z.object({
    date: z.string(),
    event: z.string(),
    source: z.string().catch(''), // ✅
  })),
  keywords: z.array(z.string()),
  summary: z.string(),
});


export type CollectedData = z.infer<typeof collectedDataSchema>;

// Extracted insights schema (from Extractor agent)
export const extractedInsightsSchema = z.object({
  key_findings: z.array(z.object({
    finding: z.string(),
    importance: z.enum(['critical', 'high', 'medium', 'low']),
    evidence_references: z.array(z.string()),
  })),
  patterns: z.array(z.object({
    pattern_type: z.string(),
    description: z.string(),
    occurrences: z.number(),
  })),
  connections: z.array(z.object({
    entity1: z.string(),
    entity2: z.string(),
    connection_type: z.string(),
    strength: z.enum(['strong', 'moderate', 'weak']),
    details: z.string(),
  })),
  data_gaps: z.array(z.string()),
  confidence_assessment: z.object({
    overall_confidence: z.number().min(0).max(1),
    data_quality: z.enum(['excellent', 'good', 'fair', 'poor']),
    completeness: z.number().min(0).max(1),
  }),
});

export type ExtractedInsights = z.infer<typeof extractedInsightsSchema>;

// Risk assessment schema (from Risk agent)
export const riskAssessmentSchema = z.object({
  risk_level: z.enum(['critical', 'high', 'medium', 'low', 'minimal']),
  risk_score: z.number().min(0).max(100),
  risk_categories: z.array(z.object({
    category: z.string(),
    severity: z.enum(['critical', 'high', 'medium', 'low', 'minimal']),
    description: z.string(),
    indicators: z.array(z.string()),
    mitigation_suggestions: z.array(z.string()),
  })),
  red_flags: z.array(z.object({
    flag: z.string(),
    severity: z.enum(['critical', 'high', 'medium', 'low']),
    explanation: z.string(),
  })),
  threat_indicators: z.array(z.string()),
  reputation_assessment: z.object({
    overall_reputation: z.enum(['excellent', 'good', 'neutral', 'concerning', 'poor']),
    factors: z.array(z.string()),
  }),
  recommendations: z.array(z.string()),
});

export type RiskAssessment = z.infer<typeof riskAssessmentSchema>;

// Final OSINT report schema (from Writer agent)
export const osintReportSchema = z.object({
  report_id: z.string(),
  generated_at: z.string(),
  target_summary: z.string(),
  executive_summary: z.string(),
  
  // Collected data section
  collected_data: collectedDataSchema,
  
  // Extracted insights section
  insights: extractedInsightsSchema,
  
  // Risk assessment section
  risk_assessment: riskAssessmentSchema,
  
  // Final analysis
  detailed_analysis: z.object({
    overview: z.string(),
    key_findings: z.array(z.object({
      title: z.string(),
      description: z.string(),
      evidence: z.array(z.string()),
      implications: z.string(),
    })),
    behavioral_patterns: z.array(z.string()),
    network_analysis: z.string(),
    temporal_analysis: z.string(),
  }),
  
  // Conclusions and recommendations
  conclusions: z.object({
    primary_conclusions: z.array(z.string()),
    limitations: z.array(z.string()),
    confidence_level: z.enum(['very_high', 'high', 'moderate', 'low', 'very_low']),
    next_steps: z.array(z.string()),
  }),
  
  // Metadata
  metadata: z.object({
    evidence_count: z.number(),
    processing_time_ms: z.number(),
    ai_model_used: z.string(),
    report_version: z.string(),
  }),
});

export type OsintReport = z.infer<typeof osintReportSchema>;

// Input schema for the orchestrator
export const osintInputSchema = z.object({
  evidence: z.array(evidenceItemSchema).min(1, 'At least one piece of evidence is required'),
  target_description: z.string().optional(),
  investigation_focus: z.enum(['general', 'security', 'reputation', 'relationships', 'timeline']).optional(),
  depth: z.enum(['quick', 'standard', 'deep']).optional().default('standard'),
});

export type OsintInput = z.infer<typeof osintInputSchema>;
