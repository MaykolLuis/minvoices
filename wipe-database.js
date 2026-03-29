const Database = require('better-sqlite3');
const path = require('path');

// Database path
const dbPath = path.join(__dirname, 'data', 'minvoices.db');
const db = new Database(dbPath);

function wipeDatabase() {
  console.log('🧹 Wiping database clean...\n');
  
  try {
    // Get current data summary
    const tables = [
      { name: 'users', query: 'SELECT COUNT(*) as count FROM users' },
      { name: 'businesses', query: 'SELECT COUNT(*) as count FROM businesses' },
      { name: 'currencies', query: 'SELECT COUNT(*) as count FROM currencies' },
      { name: 'tax_rates', query: 'SELECT COUNT(*) as count FROM tax_rates' },
      { name: 'payment_methods', query: 'SELECT COUNT(*) as count FROM payment_methods' },
      { name: 'invoice_status', query: 'SELECT COUNT(*) as count FROM invoice_status' },
      { name: 'job_titles', query: 'SELECT COUNT(*) as count FROM job_titles' },
      { name: 'countries', query: 'SELECT COUNT(*) as count FROM countries' },
      { name: 'audit_logs', query: 'SELECT COUNT(*) as count FROM audit_logs' },
      { name: 'user_businesses', query: 'SELECT COUNT(*) as count FROM user_businesses' }
    ];
    
    console.log('📊 Current data:');
    tables.forEach(table => {
      try {
        const result = db.prepare(table.query).get();
        console.log(`  ${table.name}: ${result.count} records`);
      } catch (error) {
        console.log(`  ${table.name}: Error - ${error.message}`);
      }
    });
    
    console.log('\n🗑️ Deleting all data...');
    
    // Delete all data in correct order (respecting foreign keys)
    const deleteOperations = [
      'DELETE FROM user_businesses',
      'DELETE FROM audit_logs',
      'DELETE FROM users',
      'DELETE FROM businesses',
      'DELETE FROM currencies',
      'DELETE FROM tax_rates',
      'DELETE FROM payment_methods',
      'DELETE FROM invoice_status',
      'DELETE FROM job_titles',
      'DELETE FROM countries'
    ];
    
    let totalDeleted = 0;
    
    deleteOperations.forEach(operation => {
      try {
        const result = db.prepare(operation).run();
        const tableName = operation.replace('DELETE FROM ', '');
        console.log(`  ✓ Deleted ${result.changes} records from ${tableName}`);
        totalDeleted += result.changes;
      } catch (error) {
        console.log(`  ⚠ ${operation}: ${error.message}`);
      }
    });
    
    // Reset sequences
    try {
      db.prepare("DELETE FROM sqlite_sequence").run();
      console.log('  ✓ Reset autoincrement sequences');
    } catch (error) {
      console.log(`  ⚠ Sequence reset: ${error.message}`);
    }
    
    // Vacuum database
    db.prepare("VACUUM").run();
    console.log('  ✓ Database optimized');
    
    console.log(`\n🎉 Successfully deleted ${totalDeleted} total records!`);
    console.log('\n🚀 Database is completely fresh and ready for testing!');
    console.log('\n📋 Next steps:');
    console.log('  1. Navigate to http://localhost:3000/auth');
    console.log('  2. Test signup flow');
    console.log('  3. Verify setup page appears');
    console.log('  4. Check server console for debug logs');
    
  } catch (error) {
    console.error('❌ Wipe failed:', error.message);
  } finally {
    db.close();
  }
}

// Run the wipe function
if (require.main === module) {
  wipeDatabase();
}

module.exports = { wipeDatabase };
