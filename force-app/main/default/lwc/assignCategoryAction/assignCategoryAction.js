import { LightningElement, api, track, wire } from 'lwc';
import { CloseActionScreenEvent } from 'lightning/actions';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import { getRecord } from 'lightning/uiRecordApi';
import getCategoryMapping from '@salesforce/apex/ProductFamilyAssignerController.getCategoryMapping';
import assignCategory from '@salesforce/apex/ProductFamilyAssignerController.assignCategory';

export default class AssignCategoryAction extends LightningElement {

    @api recordId;

    @track isLoading = false;
    @track categoryMappedField = '';
    @track categoryFieldValue = '';
    @track hasError = false;
    @track errorMessage = '';

    fieldApiPath = null;

    connectedCallback() {
        this.isLoading = true;
        getCategoryMapping({ productId: this.recordId })
            .then(result => {
                console.log('Category result: ' + JSON.stringify(result));
                this.categoryMappedField = result.categoryMappedField || 'Not Mapped';
                this.categoryFieldValue  = result.categoryFieldValue  || '';
                if (this.categoryMappedField && this.categoryMappedField !== 'Not Mapped') {
                    this.fieldApiPath = 'Product2.' + this.categoryMappedField;
                }
            })
            .catch(error => {
                this.hasError = true;
                this.errorMessage = 'Failed to load category mapping.';
                console.error(error);
            })
            .finally(() => {
                this.isLoading = false;
            });
    }

    @wire(getRecord, { recordId: '$recordId', fields: '$fieldApiPath' })
    wiredRecord({ data, error }) {
        if (data && this.categoryMappedField) {
            try {
                this.categoryFieldValue = data.fields[this.categoryMappedField]?.value || '';
                console.log('Wire category value: ' + this.categoryFieldValue);
            } catch(e) {
                console.error('Wire error', e);
            }
        }
    }

    handleAssign() {
        if (!this.categoryFieldValue) {
            this.hasError = true;
            this.errorMessage = 'No Category value found on this Product.';
            return;
        }
        this.isLoading = true;
        assignCategory({ productId: this.recordId, categoryValue: this.categoryFieldValue })
            .then(() => {
                this.dispatchEvent(new ShowToastEvent({
                    title: 'Success',
                    message: 'Category assigned successfully!',
                    variant: 'success'
                }));
                this.dispatchEvent(new CloseActionScreenEvent());
            })
            .catch(error => {
                this.hasError = true;
                this.errorMessage = 'Failed to assign Category.';
                console.error(error);
            })
            .finally(() => {
                this.isLoading = false;
            });
    }

    handleCancel() {
        this.dispatchEvent(new CloseActionScreenEvent());
    }
}