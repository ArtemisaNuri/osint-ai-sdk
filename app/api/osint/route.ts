import { NextRequest, NextResponse } from 'next/server';
import { osintInputSchema, type OsintReport } from '@/lib/osint/schema';
import { createStreamingOrchestrator } from '@/lib/osint/orchestrator';

/**
 * POST /api/osint
 * Runs OSINT analysis with streaming progress updates
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    
    // Validate input
    const validationResult = osintInputSchema.safeParse(body);
    if (!validationResult.success) {
      return NextResponse.json(
        {
          error: 'Invalid input',
          details: validationResult.error.flatten(),
        },
        { status: 400 }
      );
    }

    const input = validationResult.data;

    // Create a TransformStream for streaming responses
    const encoder = new TextEncoder();
    const stream = new TransformStream();
    const writer = stream.writable.getWriter();

    // Start the analysis in the background
    (async () => {
      try {
        let report: OsintReport | null = null;

        // Create orchestrator with progress callback
        const orchestrator = createStreamingOrchestrator(
          (stage: string, message: string, data?: any) => {
            // Send progress update as Server-Sent Event (SSE)
            const event = {
              type: 'progress',
              stage,
              message,
              data,
              timestamp: new Date().toISOString(),
            };
            
            writer.write(
              encoder.encode(`data: ${JSON.stringify(event)}\n\n`)
            );
          },
          {
            model: body.model || 'gpt-4o',
            temperature: body.temperature ?? 0.3,
            maxTokens: body.maxTokens || 4000,
          }
        );

        // Run the analysis
        report = await orchestrator.analyze(input);

        // Send the final report
        const finalEvent = {
          type: 'complete',
          report,
          timestamp: new Date().toISOString(),
        };
        
        writer.write(
          encoder.encode(`data: ${JSON.stringify(finalEvent)}\n\n`)
        );

        // Close the stream
        await writer.close();
      } catch (error) {
        // Send error event
        const errorEvent = {
          type: 'error',
          error: error instanceof Error ? error.message : 'Unknown error',
          timestamp: new Date().toISOString(),
        };
        
        writer.write(
          encoder.encode(`data: ${JSON.stringify(errorEvent)}\n\n`)
        );
        
        await writer.close();
      }
    })();

    // Return the readable stream
    return new NextResponse(stream.readable, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });
  } catch (error) {
    console.error('Error in OSINT API:', error);
    return NextResponse.json(
      {
        error: 'Internal server error',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

/**
 * GET /api/osint
 * Health check and API information
 */
export async function GET() {
  return NextResponse.json({
    name: 'OSINT Analysis API',
    version: '1.0.0',
    description: 'AI-powered Open Source Intelligence analysis',
    endpoints: {
      POST: {
        path: '/api/osint',
        description: 'Run OSINT analysis with streaming progress',
        requestBody: {
          evidence: 'Array of evidence items (required)',
          target_description: 'Description of investigation target (optional)',
          investigation_focus: 'Focus area: general|security|reputation|relationships|timeline (optional)',
          depth: 'Analysis depth: quick|standard|deep (optional, default: standard)',
          model: 'AI model to use (optional, default: gpt-4o)',
          temperature: 'Temperature for AI generation (optional, default: 0.3)',
          maxTokens: 'Maximum tokens per agent (optional, default: 4000)',
        },
        responseFormat: 'Server-Sent Events (SSE) stream',
        eventTypes: {
          progress: 'Progress updates from each agent',
          complete: 'Final report when analysis is complete',
          error: 'Error information if analysis fails',
        },
      },
      GET: {
        path: '/api/osint',
        description: 'API health check and documentation',
      },
    },
    agents: [
      {
        name: 'Collector',
        description: 'Gathers and organizes raw data from evidence',
      },
      {
        name: 'Extractor',
        description: 'Analyzes collected data to identify patterns and insights',
      },
      {
        name: 'Risk',
        description: 'Assesses risks, threats, and red flags',
      },
      {
        name: 'Writer',
        description: 'Synthesizes all information into a comprehensive final report',
      },
    ],
    status: 'operational',
  });
}
