import { generateObject } from 'ai';
import { openai } from '@ai-sdk/openai';
import {
  type OsintInput,
  type OsintReport,
  type CollectedData,
  type ExtractedInsights,
  type RiskAssessment,
  collectedDataSchema,
  extractedInsightsSchema,
  riskAssessmentSchema,
  osintReportSchema,
} from './schema';
import {
  getCollectorPrompt,
  getExtractorPrompt,
  getRiskPrompt,
  getWriterPrompt,
  getInvestigationFocusDescription,
} from './prompts';
import { createEvidenceTools } from './tools';

/**
 * Progress callback type for streaming updates
 */
export type ProgressCallback = (stage: string, message: string, data?: any) => void;

/**
 * OSINT Orchestrator Configuration
 */
export interface OrchestratorConfig {
  model?: string;
  temperature?: number;
  maxTokens?: number;
  onProgress?: ProgressCallback;
}

/**
 * Main OSINT Orchestrator
 * Coordinates the execution of all AI agents in sequence
 */
export class OsintOrchestrator {
  private config: Required<OrchestratorConfig>;

  constructor(config: OrchestratorConfig = {}) {
    this.config = {
      model: config.model || 'gpt-4o',
      temperature: config.temperature ?? 0.3,
      maxTokens: config.maxTokens || 4000,
      onProgress: config.onProgress || (() => {}),
    };
  }

  /**
   * Run the complete OSINT analysis pipeline
   */
  async analyze(input: OsintInput): Promise<OsintReport> {
    const startTime = Date.now();
    
    try {
      this.config.onProgress('initialization', 'Starting OSINT analysis...', {
        evidence_count: input.evidence.length,
        focus: input.investigation_focus,
        depth: input.depth,
      });

      // Stage 1: Collector Agent
      const collectedData = await this.runCollectorAgent(input);
      
      // Stage 2: Extractor Agent
      const insights = await this.runExtractorAgent(collectedData);
      
      // Stage 3: Risk Agent
      const riskAssessment = await this.runRiskAgent(collectedData, insights);
      
      // Stage 4: Writer Agent (Final Report)
      const report = await this.runWriterAgent(
        collectedData,
        insights,
        riskAssessment,
        input,
        startTime
      );

      this.config.onProgress('complete', 'OSINT analysis completed successfully', {
        report_id: report.report_id,
        processing_time_ms: Date.now() - startTime,
      });

      return report;
    } catch (error) {
      this.config.onProgress('error', `Analysis failed: ${error instanceof Error ? error.message : 'Unknown error'}`, { error });
      throw error;
    }
  }

  /**
   * Stage 1: Collector Agent
   * Gathers and organizes raw data from evidence
   */
  private async runCollectorAgent(input: OsintInput): Promise<CollectedData> {
    this.config.onProgress('collector', 'Collector Agent: Gathering and organizing data...');

    const prompt = getCollectorPrompt(input.evidence, input.target_description);

    try {
      const result = await generateObject({
        model: openai(this.config.model),
        schema: collectedDataSchema,
        prompt,
        temperature: this.config.temperature,
      });

      this.config.onProgress('collector', 'Collector Agent: Data collection completed', {
        entities_found: result.object.entities.length,
        relationships_found: result.object.relationships.length,
        timeline_events: result.object.timeline.length,
      });

      return result.object;
    } catch (error) {
      this.config.onProgress('collector', 'Collector Agent: Failed', { error });
      throw new Error(`Collector Agent failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Stage 2: Extractor Agent
   * Analyzes collected data to identify patterns and insights
   */
  private async runExtractorAgent(collectedData: CollectedData): Promise<ExtractedInsights> {
    this.config.onProgress('extractor', 'Extractor Agent: Analyzing patterns and extracting insights...');

    const prompt = getExtractorPrompt(JSON.stringify(collectedData, null, 2));

    try {
      const result = await generateObject({
        model: openai(this.config.model),
        schema: extractedInsightsSchema,
        prompt,
        temperature: this.config.temperature,
      });

      this.config.onProgress('extractor', 'Extractor Agent: Insights extraction completed', {
        key_findings: result.object.key_findings.length,
        patterns_detected: result.object.patterns.length,
        connections_found: result.object.connections.length,
        confidence: result.object.confidence_assessment.overall_confidence,
      });

      return result.object;
    } catch (error) {
      this.config.onProgress('extractor', 'Extractor Agent: Failed', { error });
      throw new Error(`Extractor Agent failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Stage 3: Risk Agent
   * Assesses risks, threats, and red flags
   */
  private async runRiskAgent(
    collectedData: CollectedData,
    insights: ExtractedInsights
  ): Promise<RiskAssessment> {
    this.config.onProgress('risk', 'Risk Agent: Conducting risk assessment...');

    const prompt = getRiskPrompt(
      JSON.stringify(collectedData, null, 2),
      JSON.stringify(insights, null, 2)
    );

    try {
      const result = await generateObject({
        model: openai(this.config.model),
        schema: riskAssessmentSchema,
        prompt,
        temperature: this.config.temperature,
      });

      this.config.onProgress('risk', 'Risk Agent: Risk assessment completed', {
        risk_level: result.object.risk_level,
        risk_score: result.object.risk_score,
        red_flags: result.object.red_flags.length,
        risk_categories: result.object.risk_categories.length,
      });

      return result.object;
    } catch (error) {
      this.config.onProgress('risk', 'Risk Agent: Failed', { error });
      throw new Error(`Risk Agent failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Stage 4: Writer Agent
   * Synthesizes all information into a comprehensive final report
   */
  private async runWriterAgent(
    collectedData: CollectedData,
    insights: ExtractedInsights,
    riskAssessment: RiskAssessment,
    input: OsintInput,
    startTime: number
  ): Promise<OsintReport> {
    this.config.onProgress('writer', 'Writer Agent: Synthesizing final report...');

    const prompt = getWriterPrompt(
      JSON.stringify(collectedData, null, 2),
      JSON.stringify(insights, null, 2),
      JSON.stringify(riskAssessment, null, 2),
      input.target_description,
      input.investigation_focus
    );

    try {
      const result = await generateObject({
        model: openai(this.config.model),
        schema: osintReportSchema,
        prompt,
        temperature: this.config.temperature,
      });

      // Inject the actual collected data, insights, and risk assessment
      const report: OsintReport = {
        ...result.object,
        collected_data: collectedData,
        insights,
        risk_assessment: riskAssessment,
        metadata: {
          evidence_count: input.evidence.length,
          processing_time_ms: Date.now() - startTime,
          ai_model_used: this.config.model,
          report_version: '1.0.0',
        },
      };

      this.config.onProgress('writer', 'Writer Agent: Final report completed', {
        report_id: report.report_id,
      });

      return report;
    } catch (error) {
      this.config.onProgress('writer', 'Writer Agent: Failed', { error });
      throw new Error(`Writer Agent failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Validate input before processing
   */
  private validateInput(input: OsintInput): void {
    if (!input.evidence || input.evidence.length === 0) {
      throw new Error('At least one piece of evidence is required');
    }

    // Validate each evidence item
    input.evidence.forEach((item, idx) => {
      if (!item.content || item.content.trim().length === 0) {
        throw new Error(`Evidence item ${idx + 1} has empty content`);
      }
    });
  }
}

/**
 * Convenience function to run OSINT analysis
 */
export async function runOsintAnalysis(
  input: OsintInput,
  config?: OrchestratorConfig
): Promise<OsintReport> {
  const orchestrator = new OsintOrchestrator(config);
  return orchestrator.analyze(input);
}

/**
 * Create a streaming version of the orchestrator for real-time progress updates
 */
export function createStreamingOrchestrator(onProgress: ProgressCallback, config?: Omit<OrchestratorConfig, 'onProgress'>) {
  return new OsintOrchestrator({
    ...config,
    onProgress,
  });
}
