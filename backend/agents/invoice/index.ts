// Invoice Processor AI Agent - Handles invoice risk assessment and approval
import { ArcFiState, AgentRole, InvoiceData } from '../types';
import { BaseAgent } from '../BaseAgent';

export class InvoiceProcessorAgent extends BaseAgent {
  constructor(wallet: any, geminiApiKey: string) {
    super(AgentRole.INVOICE_PROCESSOR, wallet, geminiApiKey);
  }

  // ====================
  // AGENT-SPECIFIC IMPLEMENTATIONS
  // ====================

  async process(state: ArcFiState): Promise<Partial<ArcFiState>> {
    if (!state.invoiceData || !state.invoiceId) {
      return {
        errors: [...(state.errors || []), 'Invoice data or ID missing'],
        status: 'failed'
      };
    }

    console.log(`🎫 Processing invoice: ${state.invoiceId}`);

    try {
      // Step 1: Enhanced risk assessment using AI
      const riskAssessment = await this.performAdvancedRiskAssessment(state.invoiceData);

      // Step 2: AI-driven decision making
      const decision = await this.makeApprovalDecision(state, riskAssessment);

      // Step 3: Update invoice status in database
      await this.updateInvoiceStatus(state.invoiceId, decision.status, riskAssessment);

      return {
        status: decision.status,
        riskAssessment: riskAssessment,
        nextAction: decision.nextAction,
        metadata: {
          ...state.metadata,
          aiDecision: decision,
          processingTime: new Date().toISOString()
        }
      };

    } catch (error) {
      console.error('Invoice processing error:', error);
      return {
        errors: [...(state.errors || []), `Processing failed: ${error instanceof Error ? error.message : 'Unknown error'}`],
        status: 'failed'
      };
    }
  }

  getAvailableActions(state: ArcFiState): string[] {
    switch (state.status) {
      case 'draft':
        return ['assess_risk', 'approve', 'reject', 'manual_review'];
      case 'analyzing':
        return ['approve', 'reject', 'manual_review', 'request_more_info'];
      default:
        return [];
    }
  }

  async handleEvent(eventType: string, data: any): Promise<Partial<ArcFiState>> {
    switch (eventType) {
      case 'invoice_uploaded':
        // Initialize processing for new invoice
        return await this.initializeInvoiceProcessing(data);

      case 'risk_assessment_requested':
        // Process risk assessment request
        return await this.processRiskAssessmentRequest(data);

      case 'manual_review_completed':
        // Handle manual review completion
        return await this.handleManualReviewCompletion(data);

      default:
        console.log(`Invoice Agent: Ignoring event ${eventType}`);
        return {};
    }
  }

  // ====================
  // INVOICE PROCESSING METHODS
  // ====================

  private async initializeInvoiceProcessing(data: any): Promise<Partial<ArcFiState>> {
    console.log(`📤 New invoice uploaded: ${data.invoiceId}`);

    // Get complete invoice data from database
    const invoiceData = await this.queryDatabase('invoices', { id: data.invoiceId });

    if (!invoiceData.length) {
      return {
        errors: ['Invoice not found in database'],
        status: 'failed'
      };
    }

    return {
      invoiceId: data.invoiceId,
      invoiceData: invoiceData[0],
      status: 'analyzing',
      errors: [],
      metadata: {
        uploadedAt: data.timestamp,
        source: 'event_listener'
      }
    };
  }

  private async processRiskAssessmentRequest(data: any): Promise<Partial<ArcFiState>> {
    console.log(`🔍 Risk assessment requested for invoice: ${data.invoiceId}`);

    // Get current invoice state
    const invoiceData = await this.queryDatabase('invoices', { id: data.invoiceId });

    if (!invoiceData.length) {
      return { errors: ['Invoice not found'], status: 'failed' };
    }

    return {
      invoiceId: data.invoiceId,
      invoiceData: invoiceData[0],
      status: 'analyzing'
    };
  }

  private async performAdvancedRiskAssessment(invoiceData: InvoiceData): Promise<any> {
    console.log(`🧠 Performing AI risk assessment for invoice: ${invoiceData.id}`);

    // Build comprehensive risk analysis prompt
    const riskPrompt = this.buildRiskAnalysisPrompt(invoiceData);

    // Use AI for advanced risk assessment
    const aiResponse = await this.reason(riskPrompt, {
      invoiceData,
      analysisType: 'comprehensive',
      riskTolerance: this.riskTolerance
    });

    // Parse AI response and calculate risk score
    const riskAssessment = await this.parseRiskAssessmentResponse(aiResponse, invoiceData);

    return riskAssessment;
  }

  private buildRiskAnalysisPrompt(invoiceData: InvoiceData): string {
    return `
You are a senior investment analyst at ArcFi evaluating invoice financing opportunities.

ANALYZE THIS INVOICE FOR INVESTMENT POTENTIAL:

**Invoice Details:**
- Amount: $${invoiceData.amount?.toLocaleString()} ${invoiceData.currency}
- Industry: ${invoiceData.industry}
- Due Date: ${invoiceData.dueDate}
- Description: ${invoiceData.description}
- Seller ID: ${invoiceData.sellerId}
- Buyer ID: ${invoiceData.buyerId}

**Your Task:**
1. Assess financial risk factors
2. Evaluate payment timing and reliability
3. Consider industry and business factors
4. Provide 0-100 risk score
5. Determine approval recommendation

**Risk Scoring Guidelines:**
- Very Low Risk (0-20): Exceptional quality, minimal concerns
- Low Risk (21-40): Solid fundamentals, acceptable risk
- Moderate Risk (41-60): Some concerns but manageable
- High Risk (61-80): Significant issues requiring careful evaluation
- Very High Risk (81-100): Severe problems, likely rejection

**Response Format:**
{
  "riskScore": <number 0-100>,
  "riskCategory": "Very Low|Low|Moderate|High|Very High",
  "keyRiskFactors": ["factor1", "factor2", "factor3"],
  "strengths": ["strength1", "strength2"],
  "recommendation": "approve|reject|manual_review",
  "confidence": <number 0-100>,
  "reasoning": "detailed analysis explanation"
}
  `;
  }

  private async parseRiskAssessmentResponse(aiResponse: string, invoiceData: InvoiceData): Promise<any> {
    try {
      // Clean and parse JSON response
      const cleanJson = aiResponse.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      const parsed = JSON.parse(cleanJson);

      // Validate and enhance the assessment
      return {
        score: Math.max(0, Math.min(100, parsed.riskScore || 50)),
        category: parsed.riskCategory || 'Moderate',
        keyRiskFactors: parsed.keyRiskFactors || [],
        strengths: parsed.strengths || [],
        recommendation: parsed.recommendation || 'manual_review',
        confidence: Math.max(0, Math.min(100, parsed.confidence || 70)),
        reasoning: parsed.reasoning || 'AI analysis completed',
        analysisTimestamp: new Date().toISOString(),
        modelUsed: 'gemini-2.0-flash-exp',
        processedBy: AgentRole.INVOICE_PROCESSOR
      };

    } catch (error) {
      console.error('Failed to parse AI risk assessment:', error);

      // Fallback assessment
      return this.generateFallbackRiskAssessment(invoiceData);
    }
  }

  private generateFallbackRiskAssessment(invoiceData: InvoiceData): any {
    // Simple rule-based fallback assessment
    let score = 50; // Default moderate risk

    // Amount-based adjustment
    if (invoiceData.amount) {
      if (invoiceData.amount < 1000) score -= 10;
      else if (invoiceData.amount > 50000) score += 15;
    }

    // Time-based adjustment
    if (invoiceData.dueDate) {
      const daysToDue = Math.max(0, Math.floor(
        (new Date(invoiceData.dueDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
      ));
      if (daysToDue < 7) score += 20;
      else if (daysToDue > 90) score -= 10;
    }

    return {
      score: Math.max(0, Math.min(100, score)),
      category: score < 30 ? 'Low' : score > 70 ? 'High' : 'Moderate',
      keyRiskFactors: ['Fallback assessment used'],
      recommendation: score < 60 ? 'approve' : 'manual_review',
      confidence: 50,
      reasoning: 'Fallback rule-based assessment due to AI parsing error'
    };
  }

  private async makeApprovalDecision(
    state: ArcFiState,
    riskAssessment: any
  ): Promise<{ status: string; nextAction: string }> {

    // AI-driven decision making based on risk assessment
    const decisionPrompt = `
    Based on this risk assessment, make an approval decision:

    Risk Score: ${riskAssessment.score}/100 (${riskAssessment.category})
    Key Risk Factors: ${riskAssessment.keyRiskFactors.join(', ')}
    Recommendation: ${riskAssessment.recommendation}
    Confidence: ${riskAssessment.confidence}%

    **Decision Rules:**
    - Approve if risk score ≤ 40 AND confidence ≥ 70
    - Reject if risk score ≥ 80 OR critical risk factors present
    - Manual review for all other cases

    Respond with JSON: {"decision": "approve|reject|manual_review", "reasoning": "explanation"}
    `;

    const aiDecision = await this.reason(decisionPrompt, {
      riskAssessment: riskAssessment,
      state: state
    });

    try {
      const decision = JSON.parse(aiDecision.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim());

      switch (decision.decision) {
        case 'approve':
          return { status: 'approved', nextAction: 'tokenize_invoice' };

        case 'reject':
          return { status: 'rejected', nextAction: 'notify_rejection' };

        case 'manual_review':
        default:
          return { status: 'manual_review', nextAction: 'await_human_decision' };
      }

    } catch (error) {
      console.error('Failed to parse AI decision:', error);

      // Fallback: manual review
      return { status: 'manual_review', nextAction: 'await_human_decision' };
    }
  }

  private async updateInvoiceStatus(
    invoiceId: string,
    status: string,
    riskAssessment: any
  ): Promise<void> {
    try {
      // Update invoice in database
      await this.queryDatabase('invoices', {
        id: invoiceId,
        updates: {
          status: status,
          ai_risk_score: riskAssessment.score,
          risk_category: riskAssessment.category,
          ai_analysis: JSON.stringify(riskAssessment),
          ai_processed_at: new Date().toISOString()
        }
      });

      console.log(`✅ Invoice ${invoiceId} updated: ${status}`);

    } catch (error) {
      console.error(`❌ Failed to update invoice ${invoiceId}:`, error);
      throw new Error(`Database update failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private async handleManualReviewCompletion(data: any): Promise<Partial<ArcFiState>> {
    console.log(`👥 Manual review completed for invoice: ${data.invoiceId}`);

    // Get updated invoice data
    const invoiceData = await this.queryDatabase('invoices', { id: data.invoiceId });

    if (!invoiceData.length) {
      return { errors: ['Invoice not found after manual review'] };
    }

    return {
      invoiceId: data.invoiceId,
      invoiceData: invoiceData[0],
      status: invoiceData[0].status,
      metadata: {
        manualReviewCompleted: true,
        reviewedBy: data.reviewerId,
        reviewTimestamp: data.timestamp
      }
    };
  }

  // ====================
  // AGENT-SPECIFIC TOOLS
  // ====================

  protected addAgentSpecificTools(): void {
    this.tools.set('risk_assessment', this.riskAssessmentTool.bind(this));
    this.tools.set('invoice_validation', this.invoiceValidationTool.bind(this));
    this.tools.set('historical_comparison', this.historicalComparisonTool.bind(this));
  }

  private async riskAssessmentTool(params: { invoiceId: string }): Promise<any> {
    const invoiceData = await this.queryDatabase('invoices', { id: params.invoiceId });
    if (!invoiceData.length) throw new Error('Invoice not found');

    return await this.performAdvancedRiskAssessment(invoiceData[0]);
  }

  private async invoiceValidationTool(params: { invoiceData: any }): Promise<any> {
    // Validate invoice data structure and completeness
    const required = ['amount', 'dueDate', 'description', 'sellerId'];
    const missing = required.filter(field => !params.invoiceData[field]);

    return {
      isValid: missing.length === 0,
      missingFields: missing,
      completeness: ((required.length - missing.length) / required.length) * 100
    };
  }

  private async historicalComparisonTool(params: { sellerId: string; amount: number }): Promise<any> {
    // Compare with seller's historical invoices
    const history = await this.queryDatabase('invoices', {
      sellerId: params.sellerId,
      limit: 10
    });

    const avgAmount = history.reduce((sum, inv) => sum + (inv.amount || 0), 0) / history.length;
    const successRate = history.filter(inv => inv.status === 'settled').length / history.length;

    return {
      historicalAverage: avgAmount,
      successRate: successRate * 100,
      comparableSize: Math.abs(params.amount - avgAmount) / avgAmount < 0.5, // Within 50%
      riskAdjustment: successRate < 0.7 ? 10 : successRate > 0.9 ? -5 : 0
    };
  }

  // ====================
  // WORKFLOW INTEGRATION
  // ====================

  protected addWorkflowEdges(): void {
    // Define invoice processing workflow
    // This would integrate with LangGraph for complex multi-step processing
  }
}
