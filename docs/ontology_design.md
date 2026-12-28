# Knowledge engineering

![Hierarchy](diagrams/hierarchy.svg)

The authoritative Turtle graph is [student_support.ttl](../ontology/student_support.ttl). The equivalent RDF/XML serialization is [student_support.owl](../ontology/student_support.owl). Run the virtual environment Python with `scripts/index.py --export --samples` after a graph change, with the server stopped. Tests compare graphs for isomorphism.

![Domain and range](diagrams/relationships.svg)

Student concerns are grouped into academic, wellbeing, adjustment and financial concerns. Support resources include guidance documents and referral service types. ExampleUndergraduate is fictional. A requiresReferral edge represents a category to consider for human support, never a diagnosis, mandatory escalation or proof that a service exists. Eligibility is declared as a data property without inventing institutional values.

## Competency questions

- Which guide helps a student who keeps putting off assignments? The phrase matches PoorTimeManagement, which recommends GuideTime. Its identifier is time. The concern also links to Procrastination and StudyPlanningDifficulty.
- Which service category might help with module selection? AcademicAdvising requiresReferral Adviser. The label identifies an academic adviser, without supplying a name or location.
- Which resources describe personal adjustment? UniversityAdjustment recommends GuideAdjustment and relates to GeneralWellbeing.

The [SPARQL query](../ontology/ontology_queries.sparql) follows recommendsResource/sourceIdentifier and requiresReferral/resourceTitle. NetworkX follows subclass edges to ancestor categories and checks for cycles. Direct phrase matching uses word boundaries, sorts longer multiword phrases first and limits the result to three concepts. The enhanced search adds concept labels, up to three aliases per concept and directly related labels. IDs or assigned categories provide a ranking boost. Other candidates remain eligible. No match leaves the underlying retrieval query unchanged. An unrelated matching term can still cause query drift.

## Reproduction

1. Run the same inspection in both modes and record the query, applied filters, retrieved IDs and selected context.
2. Select the concept in Ontology explorer. Inspect the keywords and click its recommendsResource edge destination in the connections panel.
3. Compare the guide identifier with the retrieved document ID. Deleting a sample can leave the ontology recommendation without a corresponding passage.
4. Export the visualization JSON for nodes, data properties and links. Use Turtle or OWL for schema declarations. The graph view shows classes, individuals and links between them. It omits property declaration nodes.

All traversal is explicit. There is no general OWL reasoner.
