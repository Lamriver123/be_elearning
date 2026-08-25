const { Client } = require('pg');

const client = new Client({
  connectionString: 'postgresql://postgres.gawtveznpyxzlwgfagfs:Lamngoc%40123@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres'
});

client.connect().then(() => {
  return client.query(`
    SELECT t.typname, e.enumlabel
    FROM pg_type t
    JOIN pg_enum e ON t.oid = e.enumtypid
    WHERE t.typname LIKE '%enum%'
  `);
}).then(res => {
  const result = res.rows.reduce((acc, row) => {
    acc[row.typname] = acc[row.typname] || [];
    acc[row.typname].push(row.enumlabel);
    return acc;
  }, {});
  console.log("All enums:", JSON.stringify(result, null, 2));
}).catch(console.error).finally(() => client.end());
