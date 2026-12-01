# Motion references

These Prompt Motion catalog references inspired the Overture effects. Overture wrote the implementations from scratch for the web motion kit; none of the reference prompts, code or video assets are included.

- [Bold kinetic type showreel](https://prompt-motion.com/shneural-2abdfa) — @shneural; text resolving in place and rhythmic type.
- [Shape morphing through UI states](https://prompt-motion.com/twoclipping-5cba86) — @twoclipping; changing silhouettes and restrained movement.
- [Photo print app launch film](https://prompt-motion.com/twoclipping-221cab) — @twoclipping; cropped images and layered panels.
- [Landing page 3D scroll](https://prompt-motion.com/twoclipping-d89be5) — @twoclipping; spatial continuity through scroll-bound movement.

`kit/motion.js` documents each attribute. Use `data-scramble` on a short text-only heading, `data-perspective` on a noninteractive visual inside a clipped container, and `data-cursor-trail` on a positioned, clipped region. `data-stack` animates its direct `data-stack-card` children without changing reading order. `data-blob` is for positioned decorative elements marked `aria-hidden="true"`. The first child of a clipped `data-marquee-velocity` container is its track; size the track to leave room for ±100px of travel. `data-magnetic` is the kit's existing pointer effect.
