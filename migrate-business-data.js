const Database = require('better-sqlite3');
const path = require('path');

// Database path
const dbPath = path.join(__dirname, 'data', 'minvoices.db');
const db = new Database(dbPath);

// Helper function to generate UUID
function generateUUID() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

// Get existing businesses to assign IDs
function getBusinesses() {
  return db.prepare("SELECT id, name FROM businesses").all();
}

// Update currencies with business IDs
function updateCurrencies(businesses) {
  console.log('Updating currencies...');
  
  // Get currencies without business_id
  const currencies = db.prepare("SELECT code, name, symbol, decimal_places FROM currencies WHERE business_id IS NULL").all();
  
  currencies.forEach(currency => {
    // For each business, create a copy of the currency
    businesses.forEach(business => {
      const newCode = `${business.name.substring(0, 3).toUpperCase()}-${currency.code}`;
      
      try {
        db.prepare(`
          INSERT INTO currencies (code, name, symbol, decimal_places, is_default, is_active, business_id) 
          VALUES (?, ?, ?, ?, 0, 1, ?)
        `).run(newCode, currency.name, currency.symbol, currency.decimal_places, business.id);
        
        console.log(`  ✓ Created currency: ${newCode} for business: ${business.name}`);
      } catch (error) {
        // Currency might already exist, skip
        console.log(`  ⚠ Currency ${newCode} already exists for business: ${business.name}`);
      }
    });
  });
  
  console.log(`✓ Updated ${currencies.length} currencies for ${businesses.length} businesses`);
}

// Update tax rates with business IDs
function updateTaxRates(businesses) {
  console.log('Updating tax rates...');
  
  // Get tax rates without business_id
  const taxRates = db.prepare("SELECT id, name, rate, country, description FROM tax_rates WHERE business_id IS NULL").all();
  
  taxRates.forEach(taxRate => {
    // For each business, create a copy of the tax rate
    businesses.forEach(business => {
      const newId = `${business.id.substring(0, 8)}-${taxRate.id}`;
      
      try {
        db.prepare(`
          INSERT INTO tax_rates (id, name, rate, country, description, is_default, is_active, business_id) 
          VALUES (?, ?, ?, ?, ?, 0, 1, ?)
        `).run(newId, taxRate.name, taxRate.rate, taxRate.country, taxRate.description, business.id);
        
        console.log(`  ✓ Created tax rate: ${newId} for business: ${business.name}`);
      } catch (error) {
        // Tax rate might already exist, skip
        console.log(`  ⚠ Tax rate ${newId} already exists for business: ${business.name}`);
      }
    });
  });
  
  console.log(`✓ Updated ${taxRates.length} tax rates for ${businesses.length} businesses`);
}

// Update payment methods with business IDs
function updatePaymentMethods(businesses) {
  console.log('Updating payment methods...');
  
  // Get payment methods without business_id
  const paymentMethods = db.prepare("SELECT id, name, description FROM payment_methods WHERE business_id IS NULL").all();
  
  paymentMethods.forEach(paymentMethod => {
    // For each business, create a copy of the payment method
    businesses.forEach(business => {
      const newId = `${business.id.substring(0, 8)}-${paymentMethod.id}`;
      
      try {
        db.prepare(`
          INSERT INTO payment_methods (id, name, description, is_active, business_id) 
          VALUES (?, ?, ?, 1, ?)
        `).run(newId, paymentMethod.name, paymentMethod.description, business.id);
        
        console.log(`  ✓ Created payment method: ${newId} for business: ${business.name}`);
      } catch (error) {
        // Payment method might already exist, skip
        console.log(`  ⚠ Payment method ${newId} already exists for business: ${business.name}`);
      }
    });
  });
  
  console.log(`✓ Updated ${paymentMethods.length} payment methods for ${businesses.length} businesses`);
}

// Update invoice statuses with business IDs
function updateInvoiceStatuses(businesses) {
  console.log('Updating invoice statuses...');
  
  // Get invoice statuses without business_id
  const invoiceStatuses = db.prepare("SELECT id, name, description, color FROM invoice_status WHERE business_id IS NULL").all();
  
  invoiceStatuses.forEach(invoiceStatus => {
    // For each business, create a copy of the invoice status
    businesses.forEach(business => {
      const newId = `${business.id.substring(0, 8)}-${invoiceStatus.id}`;
      
      try {
        db.prepare(`
          INSERT INTO invoice_status (id, name, description, color, is_active, business_id) 
          VALUES (?, ?, ?, ?, 1, ?)
        `).run(newId, invoiceStatus.name, invoiceStatus.description, invoiceStatus.color, business.id);
        
        console.log(`  ✓ Created invoice status: ${newId} for business: ${business.name}`);
      } catch (error) {
        // Invoice status might already exist, skip
        console.log(`  ⚠ Invoice status ${newId} already exists for business: ${business.name}`);
      }
    });
  });
  
  console.log(`✓ Updated ${invoiceStatuses.length} invoice statuses for ${businesses.length} businesses`);
}

// Update job titles with business IDs
function updateJobTitles(businesses) {
  console.log('Updating job titles...');
  
  // Get job titles without business_id
  const jobTitles = db.prepare("SELECT id, name, description FROM job_titles WHERE business_id IS NULL").all();
  
  jobTitles.forEach(jobTitle => {
    // For each business, create a copy of the job title
    businesses.forEach(business => {
      const newId = `${business.id.substring(0, 8)}-${jobTitle.id}`;
      
      try {
        db.prepare(`
          INSERT INTO job_titles (id, name, description, business_id) 
          VALUES (?, ?, ?, ?)
        `).run(newId, jobTitle.name, jobTitle.description, business.id);
        
        console.log(`  ✓ Created job title: ${newId} for business: ${business.name}`);
      } catch (error) {
        // Job title might already exist, skip
        console.log(`  ⚠ Job title ${newId} already exists for business: ${business.name}`);
      }
    });
  });
  
  console.log(`✓ Updated ${jobTitles.length} job titles for ${businesses.length} businesses`);
}

// Add sample business-specific data for testing
function addSampleData(businesses) {
  console.log('Adding sample business-specific data...');
  
  if (businesses.length === 0) {
    console.log('  ⚠ No businesses found, skipping sample data');
    return;
  }
  
  const firstBusiness = businesses[0];
  
  // Sample currencies for the first business
  const sampleCurrencies = [
    { code: 'BTC', name: 'Bitcoin', symbol: '₿', decimal_places: 8 },
    { code: 'ETH', name: 'Ethereum', symbol: 'Ξ', decimal_places: 18 }
  ];
  
  sampleCurrencies.forEach(currency => {
    try {
      db.prepare(`
        INSERT INTO currencies (code, name, symbol, decimal_places, is_default, is_active, business_id) 
        VALUES (?, ?, ?, ?, 0, 1, ?)
      `).run(currency.code, currency.name, currency.symbol, currency.decimal_places, firstBusiness.id);
      
      console.log(`  ✓ Added sample currency: ${currency.code} for ${firstBusiness.name}`);
    } catch (error) {
      console.log(`  ⚠ Currency ${currency.code} already exists`);
    }
  });
  
  // Sample tax rates for the first business
  const sampleTaxRates = [
    { id: generateUUID(), name: 'Digital Services Tax', rate: 5, country: 'US', description: 'Tax on digital services' },
    { id: generateUUID(), name: 'Import Tax', rate: 15, country: 'US', description: 'Tax on imported goods' }
  ];
  
  sampleTaxRates.forEach(taxRate => {
    try {
      db.prepare(`
        INSERT INTO tax_rates (id, name, rate, country, description, is_default, is_active, business_id) 
        VALUES (?, ?, ?, ?, ?, 0, 1, ?)
      `).run(taxRate.id, taxRate.name, taxRate.rate, taxRate.country, taxRate.description, firstBusiness.id);
      
      console.log(`  ✓ Added sample tax rate: ${taxRate.name} for ${firstBusiness.name}`);
    } catch (error) {
      console.log(`  ⚠ Tax rate ${taxRate.name} already exists`);
    }
  });
  
  // Sample payment methods for the first business
  const samplePaymentMethods = [
    { id: generateUUID(), name: 'Cryptocurrency', description: 'Bitcoin and other crypto payments' },
    { id: generateUUID(), name: 'Bank Transfer', description: 'Direct bank transfer' }
  ];
  
  samplePaymentMethods.forEach(paymentMethod => {
    try {
      db.prepare(`
        INSERT INTO payment_methods (id, name, description, is_active, business_id) 
        VALUES (?, ?, ?, 1, ?)
      `).run(paymentMethod.id, paymentMethod.name, paymentMethod.description, firstBusiness.id);
      
      console.log(`  ✓ Added sample payment method: ${paymentMethod.name} for ${firstBusiness.name}`);
    } catch (error) {
      console.log(`  ⚠ Payment method ${paymentMethod.name} already exists`);
    }
  });
  
  // Sample invoice statuses for the first business
  const sampleInvoiceStatuses = [
    { id: generateUUID(), name: 'Pending Review', description: 'Invoice pending review', color: '#F59E0B' },
    { id: generateUUID(), name: 'Approved', description: 'Invoice approved for payment', color: '#10B981' }
  ];
  
  sampleInvoiceStatuses.forEach(invoiceStatus => {
    try {
      db.prepare(`
        INSERT INTO invoice_status (id, name, description, color, is_active, business_id) 
        VALUES (?, ?, ?, ?, 1, ?)
      `).run(invoiceStatus.id, invoiceStatus.name, invoiceStatus.description, invoiceStatus.color, firstBusiness.id);
      
      console.log(`  ✓ Added sample invoice status: ${invoiceStatus.name} for ${firstBusiness.name}`);
    } catch (error) {
      console.log(`  ⚠ Invoice status ${invoiceStatus.name} already exists`);
    }
  });
  
  // Sample job titles for the first business
  const sampleJobTitles = [
    { id: generateUUID(), name: 'Blockchain Developer', description: 'Develops blockchain applications' },
    { id: generateUUID(), name: 'Data Scientist', description: 'Analyzes data and builds ML models' }
  ];
  
  sampleJobTitles.forEach(jobTitle => {
    try {
      db.prepare(`
        INSERT INTO job_titles (id, name, description, business_id) 
        VALUES (?, ?, ?, ?)
      `).run(jobTitle.id, jobTitle.name, jobTitle.description, firstBusiness.id);
      
      console.log(`  ✓ Added sample job title: ${jobTitle.name} for ${firstBusiness.name}`);
    } catch (error) {
      console.log(`  ⚠ Job title ${jobTitle.name} already exists`);
    }
  });
}

// Display summary
function displaySummary() {
  console.log('\n=== DATABASE SUMMARY ===');
  
  const tables = [
    { name: 'currencies', query: 'SELECT COUNT(*) as total, COUNT(CASE WHEN business_id IS NULL THEN 1 END) as global, COUNT(CASE WHEN business_id IS NOT NULL THEN 1 END) as business_specific FROM currencies' },
    { name: 'tax_rates', query: 'SELECT COUNT(*) as total, COUNT(CASE WHEN business_id IS NULL THEN 1 END) as global, COUNT(CASE WHEN business_id IS NOT NULL THEN 1 END) as business_specific FROM tax_rates' },
    { name: 'payment_methods', query: 'SELECT COUNT(*) as total, COUNT(CASE WHEN business_id IS NULL THEN 1 END) as global, COUNT(CASE WHEN business_id IS NOT NULL THEN 1 END) as business_specific FROM payment_methods' },
    { name: 'invoice_status', query: 'SELECT COUNT(*) as total, COUNT(CASE WHEN business_id IS NULL THEN 1 END) as global, COUNT(CASE WHEN business_id IS NOT NULL THEN 1 END) as business_specific FROM invoice_status' },
    { name: 'job_titles', query: 'SELECT COUNT(*) as total, COUNT(CASE WHEN business_id IS NULL THEN 1 END) as global, COUNT(CASE WHEN business_id IS NOT NULL THEN 1 END) as business_specific FROM job_titles' }
  ];
  
  tables.forEach(table => {
    const result = db.prepare(table.query).get();
    console.log(`${table.name}:`);
    console.log(`  Total: ${result.total}`);
    console.log(`  Global (business_id = null): ${result.global}`);
    console.log(`  Business-specific: ${result.business_specific}`);
  });
  
  const businesses = getBusinesses();
  console.log(`\nBusinesses: ${businesses.length}`);
  businesses.forEach(business => {
    console.log(`  - ${business.name} (${business.id})`);
  });
}

// Main migration function
function migrateBusinessData() {
  console.log('🚀 Starting business data migration...\n');
  
  try {
    // Get businesses
    const businesses = getBusinesses();
    console.log(`Found ${businesses.length} businesses`);
    
    if (businesses.length === 0) {
      console.log('⚠ No businesses found. Creating a sample business...');
      const sampleBusinessId = generateUUID();
      db.prepare("INSERT INTO businesses (id, name) VALUES (?, ?)").run(sampleBusinessId, 'Sample Business');
      businesses.push({ id: sampleBusinessId, name: 'Sample Business' });
    }
    
    // Update all tables
    updateCurrencies(businesses);
    updateTaxRates(businesses);
    updatePaymentMethods(businesses);
    updateInvoiceStatuses(businesses);
    updateJobTitles(businesses);
    
    // Add sample data
    addSampleData(businesses);
    
    // Display summary
    displaySummary();
    
    console.log('\n✅ Migration completed successfully!');
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
  } finally {
    db.close();
  }
}

// Run migration
if (require.main === module) {
  migrateBusinessData();
}

module.exports = { migrateBusinessData };
