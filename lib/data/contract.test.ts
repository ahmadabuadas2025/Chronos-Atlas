import { readFileSync } from 'node:fs';
import Ajv2020 from 'ajv/dist/2020';
import addFormats from 'ajv-formats';
import { describe, expect, it } from 'vitest';

const contract = JSON.parse(readFileSync('schema/data-contract.json', 'utf8'));
const ajv = new Ajv2020({ strict: false, allErrors: true });
addFormats(ajv);

describe('schema/data-contract.json (for chronos-research-crew)', () => {
  it('has a MAJOR.MINOR version and the schemas hash', () => {
    expect(contract.version).toMatch(/^\d+\.\d+$/);
    expect(contract.hash).toMatch(/^[0-9a-f]{64}$/);
  });
  it.each(Object.keys(contract.tables))('accepts the published %s table', (name) => {
    const validate = ajv.compile(contract.tables[name]);
    const data = JSON.parse(readFileSync(`data/${name}.json`, 'utf8'));
    expect(validate(data), JSON.stringify(validate.errors?.slice(0, 3))).toBe(true);
  });
  it('accepts data/evidence.json and refuses a figure with a missing field', () => {
    expect(
      ajv.compile(contract.evidence)(JSON.parse(readFileSync('data/evidence.json', 'utf8'))),
    ).toBe(true);
    const figures = JSON.parse(readFileSync('data/figures.json', 'utf8'));
    const broken = { ...figures[0] };
    delete broken.name;
    expect(ajv.compile(contract.tables.figures)([broken])).toBe(false);
  });
});
