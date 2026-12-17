import { MemoryUserRepository } from '../src/store/memory.js';
import { describeUserRepository } from './support/userRepositoryContract.js';

describeUserRepository('Memory', () => new MemoryUserRepository());
