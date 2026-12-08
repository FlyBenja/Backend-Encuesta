const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const json = (schema: object) => ({ 'application/json': { schema } });
const response = (description: string, schema: object) => ({ description, content: json(schema) });
const body = (name: string) => ({ required: true, content: json(ref(name)) });
const error = (description: string) => response(description, ref('Error'));
const secured = [{ bearerAuth: [] }];
const authErrors = { '401': error('Token ausente, vencido, revocado o inválido'), '403': error('Origen no autorizado') };
const success = (description: string, schema: string) => response(description, ref(schema));
const str = (maxLength: number) => ({ type: 'string', minLength: 1, maxLength });
const id = { type: 'integer', minimum: 1 };
const count = { type: 'integer', minimum: 0 };
const credentials = { tags: ['Autenticación'], requestBody: body('Credentials') };
const array = (name: string) => ({ type: 'array', items: ref(name) });
const obj = (properties: object, required: string[]) => ({ type: 'object', properties, required, additionalProperties: false });
const common = { '429': { description: 'Demasiadas solicitudes' }, '500': error('Error interno') };
export const openapi = {
  openapi: '3.0.3',
  info: { title: 'Encuesta Guatemala API', version: '3.1.0', description: 'API de encuesta independiente. Para probar rutas administrativas, ejecutá POST /admin/login, copiá token y usá Authorize (sin escribir Bearer). El frontend y Swagger utilizan Authorization: Bearer. Los reportes contienen resultados agregados, no preferencias identificables.' },
  servers: [{ url: '/api', description: 'Servidor actual' }],
  tags: ['Sistema', 'Autenticación', 'Encuestas', 'Candidatos', 'Reportes'].map(name => ({ name })),
  paths: {
    '/health': { get: { tags: ['Sistema'], summary: 'Comprobar disponibilidad', responses: { '200': success('API disponible', 'Health'), '503': response('Base de datos no disponible', ref('Health')), ...common } } },
    '/candidates': { get: { tags: ['Candidatos'], summary: 'Opciones activas públicas', responses: { '200': response('Listado', array('PublicCandidate')), ...common } } },
    '/survey': { post: { tags: ['Encuestas'], summary: 'Registrar respuesta voluntaria y, opcionalmente, contacto', description: 'Incrementa un conteo agregado. En el mismo envío se pueden incluir datos de contacto y coordenadas opcionales, que se guardan por separado y nunca se vinculan al reporte electoral.', requestBody: body('UnifiedSurvey'), responses: { '201': success('Respuesta registrada', 'Message'), '400': error('Datos o consentimiento inválidos'), ...common } } },
    '/contacts': { post: { tags: ['Encuestas'], summary: 'Registrar contacto voluntario independiente', description: 'Formulario independiente. Las coordenadas son opcionales y requieren consentLocation=true. No admite candidato ni identificadores de encuesta.', requestBody: body('ContactSubmission'), responses: { '201': success('Contacto registrado', 'Message'), '400': error('Datos inválidos'), ...common } } },
    '/admin/login': { post: { ...credentials, summary: 'Iniciar sesión y obtener JWT Bearer', responses: { '200': success('Token emitido', 'Token'), '401': error('Credenciales inválidas'), ...common } } },
    '/admin/token': { post: { ...credentials, summary: 'Obtener JWT Bearer para Swagger o clientes API', responses: { '200': success('Token emitido', 'Token'), '401': error('Credenciales inválidas'), ...common } } },
    '/admin/me': { get: { tags: ['Autenticación'], summary: 'Usuario autenticado', security: secured, responses: { '200': success('Usuario actual', 'User'), ...authErrors, ...common } } },
    '/admin/logout': { post: { tags: ['Autenticación'], summary: 'Revocar JWT actual', security: secured, responses: { '200': success('Sesión cerrada', 'Ok'), ...authErrors, ...common } } },
    '/admin/candidates': {
      get: { tags: ['Candidatos'], summary: 'Listar opciones administrativas', security: secured, responses: { '200': response('Listado', array('Candidate')), ...authErrors, ...common } },
      post: { tags: ['Candidatos'], summary: 'Crear opción', security: secured, requestBody: body('CandidateInput'), responses: { '201': success('Opción creada', 'Candidate'), '400': error('Nombre inválido o duplicado'), ...authErrors, ...common } },
    },
    '/admin/candidates/{id}': { patch: { tags: ['Candidatos'], summary: 'Activar o desactivar opción', security: secured, parameters: [{ name: 'id', in: 'path', required: true, schema: id }], requestBody: body('ActiveInput'), responses: { '200': success('Opción actualizada', 'ActiveResult'), '400': error('Solicitud inválida'), '404': error('Opción no encontrada'), ...authErrors, ...common } },
      put: { tags: ['Candidatos'], summary: 'Corregir nombre de opción', security: secured, parameters: [{ name: 'id', in: 'path', required: true, schema: id }], requestBody: body('CandidateInput'), responses: { '200': success('Opción actualizada', 'Candidate'), '400': error('Solicitud inválida'), '404': error('Opción no encontrada'), '409': error('Nombre duplicado'), ...authErrors, ...common } },
      delete: { tags: ['Candidatos'], summary: 'Eliminar opción sin respuestas', security: secured, parameters: [{ name: 'id', in: 'path', required: true, schema: id }], responses: { '200': success('Opción eliminada', 'Ok'), '400': error('Solicitud inválida'), '404': error('Opción no encontrada'), '409': error('Opción con respuestas; desactivar en su lugar'), ...authErrors, ...common } },
    },
    '/neighborhoods': { get: { tags: ['Reportes'], summary: 'Catálogo público de barrios habilitados (sin registros de personas)', responses: { '200': response('Catálogo', array('Neighborhood')), ...common } } },
    '/admin/municipalities': { get: { tags: ['Reportes'], summary: 'Catálogo municipal', security: secured, responses: { '200': response('Municipios', array('Municipality')), '503': error('Cartografía no disponible'), ...authErrors, ...common } } },
    '/admin/neighborhoods': { get: { tags: ['Reportes'], summary: 'Catálogo completo de barrios', security: secured, responses: { '200': response('Catálogo', array('Neighborhood')), ...authErrors, ...common } }, post: { tags: ['Reportes'], summary: 'Agregar barrio o colonia', security: secured, requestBody: body('NeighborhoodInput'), responses: { '201': success('Barrio creado','Neighborhood'), '400': error('Datos inválidos'), '409': error('Barrio duplicado'), '503': error('Cartografía no disponible'), ...authErrors, ...common } } },
    '/admin/neighborhoods/{id}': { patch: { tags: ['Reportes'], summary: 'Activar o desactivar barrio', security: secured, parameters: [{ name:'id', in:'path', required:true, schema:id }], requestBody:body('ActiveInput'), responses:{ '200':success('Barrio actualizado','Neighborhood'), '400':error('Datos inválidos'), '404':error('Barrio no encontrado'), ...authErrors,...common } } },
    '/admin/territories': { get: { tags: ['Reportes'], summary: 'Estadísticas territoriales agregadas', security: secured, responses: { '200': { description: 'Conteos municipales y contactos por zonas en rangos; grupos menores de diez ocultos' }, '503': error('Cartografía no disponible'), ...authErrors, ...common } } },
    '/admin/stats': { get: { tags: ['Reportes'], summary: 'Consultar conteos agregados', security: secured, parameters: [ { name: 'candidateId', in: 'query', schema: id } ], responses: { '200': success('Resultados agregados', 'Stats'), '400': error('Filtro inválido'), ...authErrors, ...common } } },
  },
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    schemas: {
      Error: obj({ error: { type: 'string' } }, ['error']), Message: obj({ message: { type: 'string' } }, ['message']), Health: obj({ status: { type: 'string', example: 'ok' } }, ['status']), Ok: obj({ ok: { type: 'boolean' } }, ['ok']),
      Credentials: obj({ username: { ...str(80), example: 'admin' }, password: { ...str(300), format: 'password', example: 'TU_CONTRASEÑA_LOCAL' } }, ['username','password']),
      User: obj({ username: str(80) }, ['username']),
      Token: obj({ username: str(80), token: { type: 'string' }, tokenType: { type: 'string', example: 'Bearer' }, expiresIn: { type: 'integer', example: 28800, description: 'Segundos' } }, ['username','token','tokenType','expiresIn']),
      PublicCandidate: obj({ id, name: str(90) }, ['id','name']), Candidate: obj({ id, name: str(90), active: { type: 'integer', enum: [0,1] } }, ['id','name','active']), CandidateInput: obj({ name: { ...str(90), example: 'Opción de prueba' } }, ['name']), ActiveInput: obj({ active: { type: 'boolean' } }, ['active']), ActiveResult: obj({ id, active: { type: 'boolean' } }, ['id','active']),
      Survey: obj({ candidateId: id, consentSurvey: { type: 'boolean', enum: [true] } }, ['candidateId','consentSurvey']),
      UnifiedSurvey: obj({ candidateId: id, consentSurvey: { type: 'boolean', enum: [true] }, consentTerritory: {type:'boolean',enum:[true]}, contact: ref('Contact'), coordinates: ref('Coordinates'), consentLocation: { type: 'boolean', description: 'Debe ser true si se incluyen coordenadas' } }, ['candidateId','consentSurvey']),
      ContactSubmission: obj({ consentContact: { type: 'boolean', enum: [true] }, contact: ref('Contact'), coordinates: ref('Coordinates'), consentLocation: { type: 'boolean', description: 'Debe ser true si se incluyen coordenadas' } }, ['consentContact','contact']),
      Coordinates: obj({ latitude: {type:'number', format:'double', minimum:-90, maximum:90}, longitude: {type:'number', format:'double', minimum:-180, maximum:180} }, ['latitude','longitude']),
      Municipality: obj({ department:str(100),municipality:str(100) }, ['department','municipality']),
      NeighborhoodInput: obj({ department:str(100),municipality:str(100),name:str(55) }, ['department','municipality','name']),
      Neighborhood: obj({ id,department:str(100),municipality:str(100),name:str(55),active:{type:'boolean'} }, ['id','department','municipality','name','active']),
      Contact: obj({ firstName: str(80), lastName: str(100), address: str(200), neighborhood: str(100), neighborhoodId: {...id, description:"Identificador opcional del catálogo; el servidor usa su nombre oficial."}, phone: { type: 'string', pattern: '^\\+?[0-9\\s-]{8,18}$' } }, ['firstName','lastName','address','neighborhood','phone']),
      CandidateCount: obj({ id, name: str(90), active: { type: 'integer', enum: [0,1] }, total: count }, ['id','name','active','total']),
      Stats: obj({ total: count, byCandidate: array('CandidateCount'), contactCount: count }, ['total','byCandidate','contactCount']),
    },
  },
};
