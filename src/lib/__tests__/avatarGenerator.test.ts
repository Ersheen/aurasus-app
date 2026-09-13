import { describe, it, expect } from 'vitest';
import { generateAvatarSvg, generateAvatarDataUrl } from '../avatarGenerator';

describe('generateAvatarSvg', () => {
  it('returns a data URI starting with data:image/svg+xml', () => {
    const svg = generateAvatarSvg('testuser');
    expect(svg).toMatch(/^data:image\/svg\+xml,/);
  });

  it('produces valid SVG markup', () => {
    const svg = generateAvatarSvg('testuser');
    const decoded = decodeURIComponent(svg.replace('data:image/svg+xml,', ''));
    expect(decoded).toContain('<svg');
    expect(decoded).toContain('</svg>');
    expect(decoded).toContain('xmlns="http://www.w3.org/2000/svg"');
  });

  it('respects custom size parameter', () => {
    const svg256 = generateAvatarSvg('testuser', 256);
    const decoded = decodeURIComponent(svg256.replace('data:image/svg+xml,', ''));
    expect(decoded).toContain('width="256"');
    expect(decoded).toContain('height="256"');
    expect(decoded).toContain('viewBox="0 0 256 256"');
  });

  it('is deterministic — same codename produces same SVG', () => {
    const s1 = generateAvatarSvg('alice');
    const s2 = generateAvatarSvg('alice');
    expect(s1).toBe(s2);
  });

  it('produces different avatars for different codenames', () => {
    const s1 = generateAvatarSvg('alice');
    const s2 = generateAvatarSvg('bob');
    expect(s1).not.toBe(s2);
  });

  it('handles empty string codename', () => {
    const svg = generateAvatarSvg('');
    expect(svg).toMatch(/^data:image\/svg\+xml,/);
  });

  it('handles special characters in codename', () => {
    const svg = generateAvatarSvg('@user_123!#$%');
    expect(svg).toMatch(/^data:image\/svg\+xml,/);
  });

  it('includes background gradient definition', () => {
    const svg = generateAvatarSvg('testuser');
    const decoded = decodeURIComponent(svg.replace('data:image/svg+xml,', ''));
    expect(decoded).toContain('radialGradient');
  });

  it('includes glow effect', () => {
    const svg = generateAvatarSvg('testuser');
    const decoded = decodeURIComponent(svg.replace('data:image/svg+xml,', ''));
    expect(decoded).toContain('#glow');
  });
});

describe('generateAvatarDataUrl', () => {
  it('returns a 256px avatar by default', () => {
    const svg = generateAvatarDataUrl('testuser');
    const decoded = decodeURIComponent(svg.replace('data:image/svg+xml,', ''));
    expect(decoded).toContain('width="256"');
    expect(decoded).toContain('height="256"');
  });

  it('is deterministic', () => {
    const d1 = generateAvatarDataUrl('testuser');
    const d2 = generateAvatarDataUrl('testuser');
    expect(d1).toBe(d2);
  });
});
