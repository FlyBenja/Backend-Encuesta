import assert from 'node:assert/strict';
import {surveySchema,contactSubmissionSchema,unifiedSurveySchema} from '../src/modules/encuestas/encuestaSchema.ts';
const survey={candidateId:1,consentSurvey:true};
const contact={consentContact:true,contact:{firstName:'Prueba',lastName:'Ficticia',address:'Ficticia',neighborhood:'Ficticia',phone:'12345678'}};
const coordinates={latitude:14.150729753006619,longitude:-90.03669400523114};
const checks=[
 [unifiedSurveySchema,{...survey,contact:{...contact.contact,neighborhoodId:2}},true],
 [unifiedSurveySchema,{...survey,contact:{...contact.contact,neighborhoodId:0}},false],
 [unifiedSurveySchema,{...survey,contact:{...contact.contact,neighborhoodId:'2'}},false],
 [unifiedSurveySchema,{...survey,neighborhoodId:2},false],
 [unifiedSurveySchema,survey,true],
 [unifiedSurveySchema,{...survey,contact:contact.contact,coordinates,consentLocation:true,consentTerritory:true},true],
 [unifiedSurveySchema,{...survey,consentTerritory:true},false],
 [unifiedSurveySchema,{...survey,coordinates,consentLocation:true,consentTerritory:true},false],
 [unifiedSurveySchema,{...survey,contact:contact.contact,coordinates,consentTerritory:true},false],
 [unifiedSurveySchema,{...survey,contact:contact.contact,coordinates,consentLocation:true},true],

 [surveySchema,survey,true], [surveySchema,{...survey,coordinates},false], [surveySchema,{...survey,department:'Guatemala'},false], [surveySchema,{...survey,contact:contact.contact},false], [surveySchema,{...survey,consentSurvey:false},false], [surveySchema,{...survey,candidateId:2147483648},false],
 [contactSubmissionSchema,contact,true], [contactSubmissionSchema,{...contact,coordinates,consentLocation:true},true], [contactSubmissionSchema,{...contact,coordinates:{latitude:0,longitude:0},consentLocation:true},true],
 [contactSubmissionSchema,{...contact,coordinates},false], [contactSubmissionSchema,{...contact,coordinates,consentLocation:false},false], [contactSubmissionSchema,{...contact,consentLocation:true},false], [contactSubmissionSchema,{...contact,candidateId:1},false], [contactSubmissionSchema,{...contact,municipality:'Guatemala'},false], [contactSubmissionSchema,{...contact,consentContact:false},false],
 ...[{latitude:91,longitude:0},{latitude:-91,longitude:0},{latitude:0,longitude:181},{latitude:0,longitude:-181},{latitude:0},{latitude:'14',longitude:0},{latitude:NaN,longitude:0},{latitude:Infinity,longitude:0}].map(coordinates=>[contactSubmissionSchema,{...contact,coordinates,consentLocation:true},false])
];
for(const [schema,input,expected] of checks) assert.equal(schema.safeParse(input).success,expected,JSON.stringify(input));
assert.deepEqual(contactSubmissionSchema.parse({...contact,coordinates,consentLocation:true}).coordinates,coordinates);
console.log(`OK: ${checks.length} casos de validación; coordenadas y consentimiento separados de la encuesta.`);
