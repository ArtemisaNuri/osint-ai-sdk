import { tool } from "ai";
import { z } from "zod";
import type { EvidenceItem } from "./schema";

/**
 * Keep these in one place so EvidenceItem.type and zod enums stay aligned.
 * If your EvidenceItem.type is already a union, you can replace this with:
 *   type EvidenceType = EvidenceItem["type"];
 */
const EVIDENCE_TYPES = ["text", "url", "social_media", "document", "image", "other"] as const;
type EvidenceType = (typeof EVIDENCE_TYPES)[number];

const ENTITY_TYPES = ["email", "url", "phone", "ip_address", "username", "hashtag"] as const;
type EntityType = (typeof ENTITY_TYPES)[number];

// Optional: if your EvidenceItem isn't typed with the union above, this keeps TS happy.
type EvidenceItemNormalized = Omit<EvidenceItem, "type"> & { type: EvidenceType };

/**
 * 1) Search evidence for specific terms or patterns
 */
const searchEvidenceParams = z.object({
  query: z.string().describe("The search term or pattern to look for in the evidence"),
  case_sensitive: z
    .boolean()
    .optional()
    .default(false)
    .describe("Whether the search should be case-sensitive"),
  evidence_types: z
    .array(z.enum(EVIDENCE_TYPES))
    .optional()
    .describe("Filter by specific evidence types"),
});

type SearchEvidenceInput = z.infer<typeof searchEvidenceParams>;

export const searchEvidenceTool = (evidence: EvidenceItem[]) =>
  tool({
    description:
      'Search through all evidence for specific terms, keywords, or patterns. Returns matching evidence items with context.',
    inputSchema: searchEvidenceParams,
    execute: async (input: SearchEvidenceInput) => {
      const evidenceNorm = evidence as EvidenceItemNormalized[];

      const { query, case_sensitive, evidence_types } = input;

      const filtered = evidence_types
        ? evidenceNorm.filter((e) => evidence_types.includes(e.type))
        : evidenceNorm;

      const matches = filtered.filter((item) => {
        const content = case_sensitive ? item.content : item.content.toLowerCase();
        const searchTerm = case_sensitive ? query : query.toLowerCase();
        return content.includes(searchTerm);
      });

      return {
        total_matches: matches.length,
        matches: matches.map((item) => ({
          evidence_number: evidenceNorm.indexOf(item) + 1,
          type: item.type,
          content_snippet:
            item.content.substring(0, 200) + (item.content.length > 200 ? "..." : ""),
          source: item.source,
          timestamp: item.timestamp,
        })),
        summary: `Found ${matches.length} evidence items matching "${query}"`,
      };
    },
  });

/**
 * 2) Get evidence by type
 */
const getEvidenceByTypeParams = z.object({
  type: z.enum(EVIDENCE_TYPES).describe("The type of evidence to retrieve"),
});
type GetEvidenceByTypeInput = z.infer<typeof getEvidenceByTypeParams>;

export const getEvidenceByTypeTool = (evidence: EvidenceItem[]) =>
  tool({
    description: "Retrieve all evidence items of a specific type (e.g., all URLs, all social media posts, etc.)",
    inputSchema: getEvidenceByTypeParams,
    execute: async (input: GetEvidenceByTypeInput) => {
      const evidenceNorm = evidence as EvidenceItemNormalized[];
      const { type } = input;

      const matches = evidenceNorm.filter((item) => item.type === type);

      return {
        type,
        count: matches.length,
        items: matches.map((item) => ({
          evidence_number: evidenceNorm.indexOf(item) + 1,
          content: item.content,
          source: item.source,
          timestamp: item.timestamp,
          metadata: item.metadata,
        })),
      };
    },
  });

/**
 * 3) Extract potential entities from evidence
 */
const extractEntitiesParams = z.object({
  entity_types: z
    .array(z.enum(ENTITY_TYPES))
    .optional()
    .describe("Specific entity types to extract. If not provided, extracts all types."),
});
type ExtractEntitiesInput = z.infer<typeof extractEntitiesParams>;

export const extractEntitiesTool = (evidence: EvidenceItem[]) =>
  tool({
    description:
      "Extract potential entities (emails, URLs, phone numbers, IPs, usernames, hashtags) from evidence using pattern matching",
    inputSchema: extractEntitiesParams,
    execute: async (input: ExtractEntitiesInput) => {
      const evidenceNorm = evidence as EvidenceItemNormalized[];

      const patterns: Record<EntityType, RegExp> = {
        email: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g,
        url: /https?:\/\/(www\.)?[-a-zA-Z0-9@:%._\+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b([-a-zA-Z0-9()@:%_\+.~#?&//=]*)/g,
        phone: /(\+\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/g,
        ip_address:
          /\b(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\b/g,
        username: /@[A-Za-z0-9_]{1,15}\b/g,
        hashtag: /#[A-Za-z0-9_]+\b/g,
      };

      const allTypes = Object.keys(patterns) as EntityType[];
      const typesToExtract: EntityType[] = input.entity_types ?? allTypes;

      const results: Record<EntityType, Set<string>> = {
        email: new Set(),
        url: new Set(),
        phone: new Set(),
        ip_address: new Set(),
        username: new Set(),
        hashtag: new Set(),
      };

      evidenceNorm.forEach((item) => {
        for (const type of typesToExtract) {
          const m = item.content.match(patterns[type]) ?? [];
          for (const match of m) results[type].add(match);
        }
      });

      const extracted = typesToExtract.map((type) => ({
        type,
        count: results[type].size,
        items: Array.from(results[type]),
      }));

      return {
        summary: `Extracted ${extracted.reduce((sum, e) => sum + e.count, 0)} entities across ${extracted.length} types`,
        entities: extracted,
      };
    },
  });

/**
 * 4) Get evidence timeline
 */
const getEvidenceTimelineParams = z.object({
  sort_order: z.enum(["asc", "desc"]).optional().default("asc").describe("Sort order: ascending or descending"),
});
type GetEvidenceTimelineInput = z.infer<typeof getEvidenceTimelineParams>;

export const getEvidenceTimelineTool = (evidence: EvidenceItem[]) =>
  tool({
    description: "Get a chronological timeline of evidence items that have timestamps",
    inputSchema: getEvidenceTimelineParams,
    execute: async (input: GetEvidenceTimelineInput) => {
      const evidenceNorm = evidence as EvidenceItemNormalized[];
      const { sort_order } = input;

      const timestamped = evidenceNorm
        .map((item, idx) => ({
          evidence_number: idx + 1,
          type: item.type,
          content_snippet: item.content.substring(0, 150) + (item.content.length > 150 ? "..." : ""),
          source: item.source,
          timestamp: item.timestamp,
          parsed_date: item.timestamp ? new Date(item.timestamp) : null,
        }))
        .filter((item) => item.timestamp && item.parsed_date && !Number.isNaN(item.parsed_date.getTime()));

      timestamped.sort((a, b) => {
        const dateA = a.parsed_date!.getTime();
        const dateB = b.parsed_date!.getTime();
        return sort_order === "asc" ? dateA - dateB : dateB - dateA;
      });

      return {
        total_timestamped: timestamped.length,
        total_evidence: evidenceNorm.length,
        timeline: timestamped.map((item) => ({
          evidence_number: item.evidence_number,
          timestamp: item.timestamp,
          type: item.type,
          content_snippet: item.content_snippet,
          source: item.source,
        })),
      };
    },
  });

/**
 * 5) Count and analyze evidence statistics
 */
const getEvidenceStatsParams = z.object({});
type GetEvidenceStatsInput = z.infer<typeof getEvidenceStatsParams>;

export const getEvidenceStatsTool = (evidence: EvidenceItem[]) =>
  tool({
    description: "Get statistical analysis of the evidence collection (counts, types, sources, etc.)",
    inputSchema: getEvidenceStatsParams,
    execute: async (_input: GetEvidenceStatsInput) => {
      const evidenceNorm = evidence as EvidenceItemNormalized[];

      const typeCount: Record<EvidenceType, number> = {
        text: 0,
        url: 0,
        social_media: 0,
        document: 0,
        image: 0,
        other: 0,
      };

      const sourceCount: Record<string, number> = {};
      let timestampedCount = 0;
      let totalContentLength = 0;

      for (const item of evidenceNorm) {
        typeCount[item.type] += 1;

        if (item.source) sourceCount[item.source] = (sourceCount[item.source] || 0) + 1;

        if (item.timestamp) timestampedCount += 1;

        totalContentLength += item.content.length;
      }

      const avg = evidenceNorm.length > 0 ? Math.round(totalContentLength / evidenceNorm.length) : 0;

      return {
        total_evidence_items: evidenceNorm.length,
        evidence_by_type: typeCount,
        unique_sources: Object.keys(sourceCount).length,
        evidence_by_source: sourceCount,
        timestamped_items: timestampedCount,
        average_content_length: avg,
        total_content_length: totalContentLength,
      };
    },
  });

/**
 * 6) Cross-reference information across evidence
 */
const crossReferenceEvidenceParams = z.object({
  reference_term: z.string().describe("The term, name, or identifier to cross-reference"),
  context_length: z.number().optional().default(100).describe("Number of characters of context around matches"),
});
type CrossReferenceEvidenceInput = z.infer<typeof crossReferenceEvidenceParams>;

export const crossReferenceEvidenceTool = (evidence: EvidenceItem[]) =>
  tool({
    description:
      "Cross-reference a specific piece of information across all evidence to find corroborating or related mentions",
    inputSchema: crossReferenceEvidenceParams,
    execute: async (input: CrossReferenceEvidenceInput) => {
      const evidenceNorm = evidence as EvidenceItemNormalized[];
      const { reference_term, context_length } = input;

      const matches: Array<{
        evidence_number: number;
        type: EvidenceType;
        context: string;
        source?: string;
        timestamp?: string;
      }> = [];

      const lowerTerm = reference_term.toLowerCase();

      evidenceNorm.forEach((item, idx) => {
        const lowerContent = item.content.toLowerCase();
        let index = lowerContent.indexOf(lowerTerm);

        while (index !== -1) {
          const start = Math.max(0, index - context_length);
          const end = Math.min(item.content.length, index + reference_term.length + context_length);
          const context = item.content.substring(start, end);

          matches.push({
            evidence_number: idx + 1,
            type: item.type,
            context: (start > 0 ? "..." : "") + context + (end < item.content.length ? "..." : ""),
            source: item.source,
            timestamp: item.timestamp,
          });

          index = lowerContent.indexOf(lowerTerm, index + 1);
        }
      });

      const evidenceItemsWithMentions = new Set(matches.map((m) => m.evidence_number)).size;

      return {
        reference_term,
        total_mentions: matches.length,
        evidence_items_with_mentions: evidenceItemsWithMentions,
        matches,
        analysis:
          matches.length > 1
            ? `"${reference_term}" appears in ${evidenceItemsWithMentions} different evidence items with ${matches.length} total mentions. This suggests corroboration across sources.`
            : matches.length === 1
              ? `"${reference_term}" appears only once in the evidence. No corroboration available.`
              : `"${reference_term}" was not found in any evidence.`,
      };
    },
  });

/**
 * Create a tool set for a specific evidence collection
 */
export function createEvidenceTools(evidence: EvidenceItem[]) {
  return {
    searchEvidence: searchEvidenceTool(evidence),
    getEvidenceByType: getEvidenceByTypeTool(evidence),
    extractEntities: extractEntitiesTool(evidence),
    getEvidenceTimeline: getEvidenceTimelineTool(evidence),
    getEvidenceStats: getEvidenceStatsTool(evidence),
    crossReferenceEvidence: crossReferenceEvidenceTool(evidence),
  };
}
