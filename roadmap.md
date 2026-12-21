# Vinus CRM roadmap

- [ ] VINUS AI AGENT: single local-browser conversation, secure n8n/OpenAI connection, CRM insights and permission-aware actions (awaiting chat-history choice; n8n connection not linked)

- [ ] Follow-ups page (tabs, add/edit/complete/reschedule/cancel/delete, timeline)
- [ ] Site Visits page (schedule/edit/reschedule/cancel/complete/no-show/delete, timeline)
- [ ] Projects page (add/edit/view/deactivate/delete)
- [ ] Sales Pipeline kanban with drag & drop
- [ ] Lead detail page (sections + timeline + actions)
- [ ] Bulk import (CSV/XLSX, mapping, validation, duplicates skip/update, summary)
- [ ] Export filtered leads (CSV/XLSX)
- [ ] Team page (roles Admin/Director/Sales Manager/Sales Executive/HR/Marketing, status, dept)
- [ ] Per-user permissions enforced in database (view/edit scope, assign, delete, import, export)
- [ ] Assignment rules enforced in database (active users only, scope)
- [ ] Dashboard unchanged, live data refresh
- [x] Fix Follow-ups "more than one relationship" error (explicit assigned_to link)
- [x] Team Management module (add/edit/deactivate/delete, department-based lead assignment)
- [x] Lead Integrations webhook security: exact-byte Meta HMAC, canonical WordPress key header, safe retries and fixed-vector tests
- [ ] Verify real Meta and WordPress submissions with owner-configured credentials (blocked: external provider settings and live submissions are unavailable here)
- [ ] Settings page with general profile settings and integrated lead-provider configuration and logs
