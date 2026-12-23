# Website redesign — status update

**Reporting period:** Current sprint · **Launch target:** Unchanged

{% stack direction="horizontal" gap="sm" align="center" %}
**Overall status**
{% badge label="At risk" variant="warning" /%}
{% badge label="Development on track" variant="success" /%}
{% /stack %}

Discovery is complete, core designs are nearly approved, and development is underway. Content approval is the main schedule risk; the launch date remains achievable if launch-critical copy is finalized this week.

{% grid cols=3 gap="md" %}
{% stat label="Overall completion" value="60%" change="+12 pts this sprint" trend="up" /%}
{% stat label="Milestones complete" value="8 of 12" /%}
{% stat label="Open risks" value="3" change="1 high" trend="neutral" /%}
{% /grid %}

## Progress by workstream

{% grid cols=2 gap="md" %}
{% card title="Discovery & strategy" %}
{% badge label="Complete" variant="success" /%}
{% progress value=100 label="100% complete" /%}
Goals, audiences, requirements, and sitemap are approved.
{% /card %}

{% card title="UX & visual design" %}
{% badge label="On track" variant="success" /%}
{% progress value=90 label="90% complete" /%}
Core templates are approved; final responsive states are in review.
{% /card %}

{% card title="Content & migration" %}
{% badge label="At risk" variant="warning" /%}
{% progress value=60 label="60% complete" /%}
Priority pages are drafted. Legal approval and legacy-copy cleanup remain outstanding.
{% /card %}

{% card title="Development" %}
{% badge label="On track" variant="success" /%}
{% progress value=50 label="50% complete" /%}
The component library and homepage are built; remaining templates and integrations are in progress.
{% /card %}

{% card title="QA & accessibility" %}
{% badge label="In progress" variant="info" /%}
{% progress value=25 label="25% complete" /%}
The test plan is drafted, and keyboard, contrast, and device checks have started.
{% /card %}

{% card title="SEO & analytics" %}
{% badge label="On track" variant="success" /%}
{% progress value=35 label="35% complete" /%}
The measurement plan is drafted; redirect mapping and event tagging come next.
{% /card %}
{% /grid %}

## Key risks and mitigations

{% table headers=["Risk","Severity","Potential impact","Mitigation and owner"] rows=[["Final copy and legal approvals are late","High","Page build and QA could slip","Run daily reviews and escalate unresolved pages — Content lead"],["CRM and form integration lacks sandbox validation","Medium","Launch testing could be compressed","Secure access and complete smoke tests this week — Engineering lead"],["Legacy redirect inventory is incomplete","Medium","Broken journeys and organic-search traffic loss","Crawl the current site and map priority URLs before release candidate — SEO lead"]] caption="Risks are reviewed at each project checkpoint." /%}

## Next steps

1. **Approve remaining responsive designs** — Design lead, within two business days.
2. **Complete copy and legal review for launch-critical pages** — Content lead, this week.
3. **Finish CRM/form integration and smoke testing** — Engineering lead, this week.
4. **Complete the accessibility sweep and priority redirect map** — QA and SEO leads, before release candidate.
5. **Reconfirm launch scope and date** — Project manager, at the next checkpoint.

{% callout type="warning" title="Decision needed by Thursday" %}
If launch-critical content is not approved, approve a phased launch for lower-priority pages to protect the current launch date.
{% /callout %}