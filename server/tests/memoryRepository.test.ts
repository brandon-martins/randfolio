import { MemoryRepository } from '../src/store/memory.js';
import { describeRepository, type Note } from './support/repositoryContract.js';

// One shared repository: the tests keep apart by using an owner of their own each.
const repository = new MemoryRepository<Note>();

describeRepository('Memory', () => repository);
