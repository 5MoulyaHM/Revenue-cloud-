/**
 * ――――――――――――――――――――――――――――――――――――――――――――――――――――――――――――――――――――――――――――――――――
 * Class Name      : ProductFamilyAssignerController
 * Description     : Handles fetching Product_Family__c mapping and assigning
 *                   ProductCatalog / ProductCategory records for a given Product.
 * ――――――――――――――――――――――――――――――――――――――――――――――――――――――――――――――――――――――――――――――――――
 */
public with sharing class ProductFamilyAssignerController {

    private static String resolveFieldApiName(String labelOrApi) {
        if (String.isBlank(labelOrApi)) return null;

        String trimmed = labelOrApi.trim();

        if (trimmed.equalsIgnoreCase('Name') || trimmed.equalsIgnoreCase('Product Name')) {
            return 'Name';
        }

        Map<String, Schema.SObjectField> fieldMap = Schema.SObjectType.Product2.fields.getMap();

        String lowerTrimmed = trimmed.toLowerCase();

        if (fieldMap.containsKey(lowerTrimmed)) {
            return fieldMap.get(lowerTrimmed).getDescribe().getName();
        }

        for (Schema.SObjectField field : fieldMap.values()) {
            if (field.getDescribe().getLabel().equalsIgnoreCase(trimmed)) {
                return field.getDescribe().getName();
            }
        }

        return !trimmed.contains(' ') ? trimmed : null;
    }

    private static Product_Family__c getLatestMapping() {
        List<Product_Family__c> mappings = [
            SELECT Catalog__c, Category__c
            FROM Product_Family__c
            ORDER BY CreatedDate DESC
            LIMIT 1
        ];
        return mappings.isEmpty() ? null : mappings[0];
    }

    private static String getProductFieldValue(Id productId, String fieldApiName) {
        if (String.isBlank(fieldApiName)) return null;
        String soql = 'SELECT ' + fieldApiName + ' FROM Product2 WHERE Id = :productId LIMIT 1';
        List<Product2> products = Database.query(soql);
        if (products.isEmpty()) return null;
        Object val = products[0].get(fieldApiName);
        return val != null ? String.valueOf(val) : null;
    }

    private static Id getOrCreateProductCatalog(String name) {
        List<ProductCatalog> existing = [
            SELECT Id FROM ProductCatalog WHERE Name = :name LIMIT 1
        ];
        if (!existing.isEmpty()) return existing[0].Id;
        ProductCatalog pc = new ProductCatalog(Name = name);
        insert pc;
        return pc.Id;
    }

    private static Id getOrCreateProductCategory(String name, Id catalogId) {
        List<ProductCategory> existing = [
            SELECT Id FROM ProductCategory
            WHERE Name = :name AND CatalogId = :catalogId LIMIT 1
        ];
        if (!existing.isEmpty()) return existing[0].Id;
        ProductCategory pc = new ProductCategory(Name = name, CatalogId = catalogId);
        insert pc;
        return pc.Id;
    }

    private static void linkProductToCategory(Id productId, Id categoryId) {
        Boolean alreadyLinked = ![
            SELECT Id FROM ProductCategoryProduct
            WHERE ProductId = :productId AND ProductCategoryId = :categoryId LIMIT 1
        ].isEmpty();
        if (!alreadyLinked) {
            insert new ProductCategoryProduct(ProductId = productId, ProductCategoryId = categoryId);
        }
    }

    @AuraEnabled
    public static MappingResult getCatalogMapping(Id productId) {
        MappingResult result = new MappingResult();
        Product_Family__c mapping = getLatestMapping();

        if (mapping == null) {
            result.catalogMappedField = 'No mapping found';
            return result;
        }

        String fieldApi = resolveFieldApiName(mapping.Catalog__c);
        result.catalogMappedField = mapping.Catalog__c;

        if (String.isBlank(fieldApi)) {
            result.catalogFieldValue = 'Could not resolve field: ' + mapping.Catalog__c;
            return result;
        }

      result.catalogFieldValue = getProductFieldValue(productId, fieldApi) ?? '';
       return result;
    }

    @AuraEnabled
    public static MappingResult getCategoryMapping(Id productId) {
        MappingResult result = new MappingResult();
        Product_Family__c mapping = getLatestMapping();

        if (mapping == null) {
            result.categoryMappedField = 'No mapping found';
            return result;
        }

        String fieldApi = resolveFieldApiName(mapping.Category__c);
        result.categoryMappedField = mapping.Category__c;

        if (String.isBlank(fieldApi)) {
            result.categoryFieldValue = 'Could not resolve field: ' + mapping.Category__c;
            return result;
        }

       result.categoryFieldValue = getProductFieldValue(productId, fieldApi) ?? '';
        return result;
    }

    @AuraEnabled
    public static void assignCatalog(Id productId, String catalogValue) {
        if (String.isBlank(catalogValue)) return;

        Id catalogId = getOrCreateProductCatalog(catalogValue);

        Product_Family__c mapping = getLatestMapping();
        if (mapping == null) return;

        String categoryFieldApi = resolveFieldApiName(mapping.Category__c);
        if (String.isBlank(categoryFieldApi)) return;

        String categoryValue = getProductFieldValue(productId, categoryFieldApi);
        if (String.isBlank(categoryValue)) return;

        Id categoryId = getOrCreateProductCategory(categoryValue, catalogId);
        linkProductToCategory(productId, categoryId);
    }

    @AuraEnabled
    public static void assignCategory(Id productId, String categoryValue) {
        if (String.isBlank(categoryValue)) return;

        List<ProductCatalog> catalogs = [
            SELECT Id FROM ProductCatalog ORDER BY CreatedDate DESC LIMIT 1
        ];

        if (catalogs.isEmpty()) {
            throw new AuraHandledException('No ProductCatalog found. Please run Assign Catalog first.');
        }

        Id categoryId = getOrCreateProductCategory(categoryValue, catalogs[0].Id);
        linkProductToCategory(productId, categoryId);
    }

    public class MappingResult {
        @AuraEnabled public String catalogMappedField;
        @AuraEnabled public String categoryMappedField;
        @AuraEnabled public String catalogFieldValue;
        @AuraEnabled public String categoryFieldValue;
    }
}