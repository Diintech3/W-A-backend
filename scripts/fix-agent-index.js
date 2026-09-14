require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const mongoose = require('mongoose');

async function fixIndex() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('--- CONNECTED TO MONGODB ---');

    const collection = mongoose.connection.collection('aiagents');
    const indexes = await collection.indexes();
    console.log('Current indexes on aiagents collection:', indexes);

    const hasExternalAgentIdIndex = indexes.some(idx => idx.name === 'externalAgentId_1');
    if (hasExternalAgentIdIndex) {
      console.log('Dropping unique index "externalAgentId_1"...');
      await collection.dropIndex('externalAgentId_1');
      console.log('Successfully dropped unique index "externalAgentId_1"!');
    } else {
      console.log('Index "externalAgentId_1" not found or already dropped.');
    }

    const updatedIndexes = await collection.indexes();
    console.log('Updated indexes on aiagents collection:', updatedIndexes);

    process.exit(0);
  } catch (err) {
    console.error('Error fixing index:', err);
    process.exit(1);
  }
}

fixIndex();
