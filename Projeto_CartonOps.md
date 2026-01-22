# **📦 Projeto CapyWaveB: O SaaS da Indústria de Embalagens**

Base: CapyWaveB  
Alvo: Pequenas Indústrias de Cartonagem (Papelão Ondulado)  
Promessa: "Transforme retalho em lucro e orce em 30 segundos."

## **1\. As Novas Funcionalidades (MVP CapyWaveB)**

### **📐 A. Calculadora de Área e Corte (Core Feature)**

*Substitui a lógica de "Venda Simples"*

* **Lógica Atual:** Preço \= Custo \+ Margem  
* **Nova Lógica:**  
  * Área Planificada \= (2\*C \+ 2\*L \+ Orelha) \* (L \+ A \+ Abas)  
  * Custo Material \= Área Planificada \* Preço\_m²\_Chapa  
  * Custo Setup \= Valor da Faca \+ Valor do Clichê (Impressão)  
  * Preço Final \= (Custo Material \+ Margem) \+ (Setup / Quantidade)

### **🗑️ B. Gestão de Sobras (Scrap Management)**

*O recurso que "paga" o software*

* **Tabela Nova:** inventory\_scraps  
  * Campos: width, height, material\_type, quantity.  
* **Algoritmo de Sugestão:**  
  * Ao gerar um orçamento de caixa pequena, o sistema verifica:  
    SELECT \* FROM inventory\_scraps WHERE width \>= needed\_width AND height \>= needed\_height  
  * Se encontrar, exibe alerta: **"♻️ USE RETALHO DO LOTE \#123"**

### **📲 C. Orçamento "One-Click"**

*Resolve a dor de comunicação do dono*

* Interface simplificada (Mobile First).  
* Geração de PDF on-the-fly (usando jspdf no frontend).  
* Link direto para WhatsApp API: https://wa.me/PHONE?text=Olá, segue orçamento da Caixa 20x20... Link: \[URL\]

## **2\. Adaptação do Banco de Dados (Supabase)**

### **Tabelas a adicionar/modificar:**

1. **raw\_materials (Matéria Prima)**  
   * Substitui products parcialmente.  
   * Colunas: tipo\_onda (B, C, BC), gramatura, preco\_tonelada, formato\_chapa.  
2. **production\_orders (Ordens de Produção)**  
   * Substitui sales parcialmente.  
   * Colunas: client\_id, box\_dimensions, quantity, status (Corte, Vinco, Colagem, Pronto).  
3. **scraps (Retalhos)**  
   * Para controlar o que sobra e pode ser reutilizado.

## **3\. Estratégia de Monetização**

Este nicho (Indústria B2B) paga mais caro que o varejo tradicional, pois o ticket médio dele é alto.

* **Setup Fee (Consultoria):** R$ 500,00 a R$ 1.000,00 (Para você ir lá, cadastrar as chapas dele e ensinar a usar).  
* **Mensalidade:** R$ 149,90 a R$ 299,00.  
  * *Argumento:* "Uma chapa de papelão custa caro. Se o sistema evitar que você jogue 5 chapas fora por mês, ele sai de graça."

## **4\. O Caminho Crítico (MVP para o Fornecedor)**

1. **Clone o CapyWaveB.**  
2. **Limpeza:** Oculte integrações de marketplace, taxas de canal e frete complexo.  
3. **Foco:** Crie a tela "Novo Orçamento".  
   * Inputs: Comp, Larg, Alt, Qtd.  
   * Output: Preço Sugerido e Custo Estimado.  
4. **Apresente:** Leve num tablet ou notebook. Faça um orçamento NA FRENTE dele, mais rápido do que ele faz na calculadora.

**Você acabou de achar um nicho Vertical SaaS virgem e lucrativo.**
