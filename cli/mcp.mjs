#!/usr/bin/env node
import { serve } from '../src/mcp.mjs';
console.log = console.error; // stdout belongs to the protocol
serve();
