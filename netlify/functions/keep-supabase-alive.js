// netlify/functions/keep-supabase-alive.js

import { schedule } from '@netlify/functions';

// This function runs every 3 days (72 hours)
const handler = schedule('0 0 */3 * *', async (event, context) => {
  console.log('Starting Supabase keep-alive check...');
  
  // Your Supabase project URLs and anon keys
  const supabaseProjects = [
    {
      url: process.env.VITE_SUPABASE_URL,
      key: process.env.VITE_SUPABASE_ANON_KEY,
      name: 'ShareSplit'
    }
    // Add more projects as needed
  ];

  const results = [];

  for (const project of supabaseProjects) {
    if (!project.url || !project.key) {
      console.log(`Skipping ${project.name} - missing credentials`);
      continue;
    }

    try {
      // Make a simple query to keep the database active
      const response = await fetch(`${project.url}/rest/v1/rpc/ping`, {
        method: 'POST',
        headers: {
          'apikey': project.key,
          'Authorization': `Bearer ${project.key}`,
          'Content-Type': 'application/json',
          'Prefer': 'return=minimal'
        },
        body: JSON.stringify({})
      });

      if (response.ok) {
        console.log(`✅ ${project.name} - Keep alive successful`);
        results.push({ project: project.name, status: 'success' });
      } else {
        // If ping RPC doesn't exist, try a simple select query
        const fallbackResponse = await fetch(`${project.url}/rest/v1/`, {
          method: 'GET',
          headers: {
            'apikey': project.key,
            'Authorization': `Bearer ${project.key}`
          }
        });

        if (fallbackResponse.ok) {
          console.log(`✅ ${project.name} - Keep alive successful (fallback)`);
          results.push({ project: project.name, status: 'success_fallback' });
        } else {
          console.error(`❌ ${project.name} - Keep alive failed:`, response.status);
          results.push({ project: project.name, status: 'failed', error: response.status });
        }
      }
    } catch (error) {
      console.error(`❌ ${project.name} - Keep alive error:`, error.message);
      results.push({ project: project.name, status: 'error', error: error.message });
    }

    // Add small delay between requests to be respectful
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  // Return summary
  const summary = {
    timestamp: new Date().toISOString(),
    totalProjects: supabaseProjects.length,
    results: results
  };

  console.log('Keep-alive summary:', summary);

  return {
    statusCode: 200,
    body: JSON.stringify({
      message: 'Supabase keep-alive completed',
      summary: summary
    })
  };
});

export { handler };