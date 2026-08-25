const { Client } = require('pg');

const client = new Client({
  connectionString: 'postgresql://postgres.gawtveznpyxzlwgfagfs:Lamngoc%40123@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres'
});

client.connect().then(() => {
  return client.query("SELECT enum_range(NULL::exam_sections_skill_type_enum)");
}).then(res => {
  console.log("Section skills:", res.rows);
  return client.query("SELECT enum_range(NULL::questions_question_type_enum)");
}).then(res => {
  console.log("Question types:", res.rows);
}).catch(console.error).finally(() => client.end());
