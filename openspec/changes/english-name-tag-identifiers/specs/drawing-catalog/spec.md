## MODIFIED Requirements

### Requirement: El nombre del dibujo sale de la lista de configuración
Por convención, cada post del cuaderno lleva como mucho un tag de la lista de nombres de la configuración. El sitio SHALL atribuir cada dibujo al tag (facets o `tags[]`) que coincida con una entrada de la lista, comparando tras normalizar a NFC y sin distinguir mayúsculas, y mostrar el nombre de esa entrada. Si coincidiera más de uno, SHALL usar el que aparece antes en la lista. Si ningún tag coincide, SHALL usar el nombre genérico de la configuración ("o caderno").

#### Scenario: Tag en la lista
- **WHEN** the list contains `{ tag: "naia", name: "Naia" }` and the drawing carries `#NAIA`
- **THEN** the drawing is attributed to "Naia"

#### Scenario: Tag con tilde
- **WHEN** the list contains `{ tag: "uxía", name: "Uxía" }` and the drawing carries `#Uxía`
- **THEN** the drawing is attributed to "Uxía"

#### Scenario: Tag fuera de la lista
- **WHEN** el dibujo lleva `#caderno #naya` y `naya` no está en la lista
- **THEN** el dibujo se atribuye a "o caderno"
