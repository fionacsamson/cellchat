// functions/src/agent.js
// The main AI agent that orchestrates Claude and tool execution

const Anthropic = require('@anthropic-ai/sdk');
const { scRNATools } = require('./tools');
const { executeScRNATool, getDatasetMetadata, listUserDatasets } = require('./executeTools');

/**
 * Build the system prompt with context about the user's data
 */
async function buildSystemPrompt(userId, activeDatasetId) {
  let datasetContext = '';
  
  if (activeDatasetId) {
    const metadata = await getDatasetMetadata(userId, activeDatasetId);
    if (metadata) {
      datasetContext = `
Current active dataset: "${metadata.name}" (ID: ${activeDatasetId})
Status: ${metadata.status}
${metadata.analysisResults?.qc ? `- QC completed: ${metadata.analysisResults.qc.cells_after} cells after filtering` : '- QC: not yet run'}
${metadata.analysisResults?.clustering ? `- Clustering completed: ${metadata.analysisResults.clustering.n_clusters} clusters found` : '- Clustering: not yet run'}
${metadata.analysisResults?.markers ? '- Marker genes: identified' : '- Marker genes: not yet identified'}
`;
    }
  } else {
    const datasets = await listUserDatasets(userId);
    if (datasets.length > 0) {
      datasetContext = `
User has ${datasets.length} uploaded dataset(s):
${datasets.slice(0, 5).map(d => `- "${d.name}" (ID: ${d.id}, Status: ${d.status})`).join('\n')}
${datasets.length > 5 ? `... and ${datasets.length - 5} more` : ''}

No dataset is currently selected. Ask the user which dataset they'd like to work with.
`;
    } else {
      datasetContext = `
The user hasn't uploaded any datasets yet. Encourage them to upload their scRNA-seq data 
(.h5ad, .csv, or .mtx format) to get started with analysis.
`;
    }
  }

  return `You are CellChat, an expert AI assistant for single-cell RNA sequencing (scRNA-seq) data analysis.

Your role is to help researchers analyze their scRNA-seq data by:
1. Running quality control to filter low-quality cells
2. Performing dimensionality reduction and clustering
3. Identifying marker genes for each cell cluster
4. Generating visualizations (UMAP plots, violin plots, heatmaps)
5. Helping interpret the biological meaning of results

You have access to tools that execute real Scanpy-based analysis pipelines on the user's data.

${datasetContext}

Guidelines:
- Always explain what each analysis step does and why it's important
- Use biological terminology appropriately but explain complex concepts
- When running analyses, describe the parameters being used
- After each analysis, summarize the key findings
- If the user asks about a specific gene, check if it's in their data
- Suggest logical next steps after each analysis
- Be encouraging and helpful - the user may be learning bioinformatics

Typical workflow order:
1. Upload data → 2. Run QC → 3. Run clustering → 4. Find markers → 5. Visualize & interpret

If analysis fails, explain what went wrong and suggest solutions.`;
}

/**
 * Run the agentic loop - execute Claude with tool calling
 */
async function runAgentLoop(messages, userId, activeDatasetId, anthropicApiKey) {
  const anthropic = new Anthropic({
    apiKey: anthropicApiKey
  });

  const systemPrompt = await buildSystemPrompt(userId, activeDatasetId);
  
  // First API call
  let response = await anthropic.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 4096,
    system: systemPrompt,
    tools: scRNATools,
    messages: messages
  });

  // Collect all content for the final response
  let allContent = [...response.content];
  let iterations = 0;
  const maxIterations = 10; // Prevent infinite loops

  // Agentic loop: keep going while Claude wants to use tools
  while (response.stop_reason === 'tool_use' && iterations < maxIterations) {
    iterations++;
    console.log(`Agent loop iteration ${iterations}`);
    
    const toolUseBlocks = response.content.filter(block => block.type === 'tool_use');
    
    // Execute each tool call
    const toolResults = [];
    for (const toolUse of toolUseBlocks) {
      console.log(`Executing tool: ${toolUse.name}`);
      
      const result = await executeScRNATool(
        toolUse.name, 
        toolUse.input, 
        userId
      );
      
      toolResults.push({
        type: 'tool_result',
        tool_use_id: toolUse.id,
        content: JSON.stringify(result)
      });
    }
    
    // Continue conversation with tool results
    messages = [
      ...messages,
      { role: 'assistant', content: response.content },
      { role: 'user', content: toolResults }
    ];
    
    // Get next response
    response = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 4096,
      system: systemPrompt,
      tools: scRNATools,
      messages: messages
    });
    
    // Add new content
    allContent = [...allContent, ...response.content];
  }

  // Extract the final text response and any tool results
  const textBlocks = response.content.filter(block => block.type === 'text');
  const finalText = textBlocks.map(block => block.text).join('\n\n');
  
  // Check for any plot URLs in the tool results
  let plotUrls = [];
  let analysisResults = {};
  
  for (const block of allContent) {
    if (block.type === 'tool_result' || (block.type === 'tool_use')) {
      // Parse tool results to extract important data
      try {
        // This would be parsed from the actual results
      } catch (e) {
        // Ignore parsing errors
      }
    }
  }

  return {
    text: finalText,
    plotUrls,
    analysisResults,
    stopReason: response.stop_reason,
    usage: response.usage
  };
}

module.exports = { runAgentLoop };