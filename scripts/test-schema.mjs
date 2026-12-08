import assert from 'node:assert/strict';
import {surveySchema,contactSubmissionSchema} from '../src/modules/encuestas/encuestaSchema.ts';
const territory={department:'El Progreso',municipality:'Guastatoya',neighborhoodId:2};
const survey={candidateId:1,consentSurvey:true,territory};
const contact={consentContact:true,contact:{firstName:'Prueba',lastName:'Ficticia',phone:'12345678',territory}};
const cases=[
 [surveySchema,survey,true],[surveySchema,{...survey,territory:{department:'El Progreso',municipality:'Guastatoya'}},true],
 [surveySchema,{...survey,territory:undefined},false],[surveySchema,{...survey,consentSurvey:false},false],[surveySchema,{...survey,candidateId:0},false],[surveySchema,{...survey,candidateId:2147483648},false],
 [surveySchema,{...survey,contact:contact.contact},false],[surveySchema,{...survey,coordinates:{latitude:14,longitude:-90}},false],[surveySchema,{...survey,territory:{...territory,neighborhoodId:0}},false],[surveySchema,{...survey,territory:{...territory,neighborhoodId:'2'}},false],[surveySchema,{...survey,territory:{...territory,department:''}},false],[surveySchema,{...survey,territory:{...territory,municipality:''}},false],
 [contactSubmissionSchema,contact,true],[contactSubmissionSchema,{...contact,candidateId:1},false],[contactSubmissionSchema,{...contact,consentContact:false},false],[contactSubmissionSchema,{...contact,contact:{...contact.contact,address:'Ficticia'}},false],[contactSubmissionSchema,{...contact,coordinates:{latitude:14,longitude:-90}},false],[contactSubmissionSchema,{...contact,contact:{...contact.contact,phone:'abc'}},false],[contactSubmissionSchema,{...contact,contact:{...contact.contact,firstName:' '}},false]
];
for(const [schema,input,expected] of cases)assert.equal(schema.safeParse(input).success,expected,JSON.stringify(input));
console.log(`OK: ${cases.length} casos de validación.`);
